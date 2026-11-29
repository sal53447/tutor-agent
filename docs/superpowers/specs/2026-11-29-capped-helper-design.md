summary: Design for capped(), a test-prelude helper that wraps an array in a Proxy, counts whole-number index reads (and writes when capped) and throws past the budget, with counts read back through capped.count(a).

# capped() helper: read-budget proxy in the test harness (card #29)

Short design (small change). Input: [brief](../../briefs/2026-11-29-capped-helper-read-budget-proxy-in-the-t/brief.md).

## Why

Graded exercises prove complexity by counting index reads through a `Proxy` over the input. Each
lesson pastes its own Proxy (d1a, d1b ×3, d2b ×3), and the 42 problems of the sets (#32–#35) would
paste 42 more. One helper in the shared prelude replaces them. It always caps (throws past the
budget): uncapped counting took 951 ms at n = 2000 (#17), close to the 3 s timeout; capped, brute
force fails in ~13 ms.

## Goals

- `capped(base, { reads, writes })` available in every test fence, in the browser sandbox and in
  `run-snippets` (both use `PRELUDE` in `assets/runtime/harness.js`).
- One counting rule, matching the existing lessons, so converted tests accept exactly what they did.
- Copying the input (spread, `slice`, `Array.from`, …) is charged as n reads.

## Non-goals

- **No "no copying / in place" option.** d2b-04 and d2b-11 charge 100000 on any method or iterator
  access to forbid copying; that is a different rule from a budget. They keep their own Proxies.
  Can be added as an option later if the problem sets need it (Pouyan, this session).
- No help choosing budgets: authors still pick them, and a read budget separates O(n²) from
  O(n log n), not n log n from n (#17).
- d1b's out-of-range/float "bad index" check stays as it is: it is a correctness check, not a budget.

## Anti-goals

- A helper that slows tests toward the timeout (uncapped counting).
- A conversion that silently changes what an existing test accepts.

## Approaches (for reading the counts back)

1. **Proxy back, counts via side lookup** — `const a = capped(base, { reads: 4 * n }); f(a);
   capped.count(a)` → `{ reads, writes }`. One line; the learner's function gets something that looks
   like a plain array. **Chosen by Pouyan.**
2. Return a pair `{ a, count }` — explicit, but two names per use; not one line.
3. Symbol key `a[capped.reads]` — one line, but puts an odd key on the learner's array that shows
   when they log it.

## Behaviour (my calls, stated in the session, not objected to)

- **Read** = a `get` whose key is a string matching `/^\d+$/` (any non-negative integer, including
  past the end), the same rule all seven existing Proxies use. Negative, fractional, `length`,
  method and symbol keys are not counted.
- **Write** = a `set` with the same key rule; counted only when `writes` is given. `set` writes
  through to `base`, so tests can assert on `base` afterwards (d2b-10 does).
- **Options** (plan-time call): each of `reads` / `writes` is counted only when its cap is given, and at
  least one must be given; a cap must be a non-negative integer. Anything else (`capped(base)`, a typo
  like `{ read: 8000 }`) throws a `TypeError`, so a test can never run uncapped by accident. d2b-10 caps
  writes only. `base` must be an array (`TypeError` otherwise).
- **Cap**: the read that makes the count exceed `reads` throws `Error("over the read budget (<cap>)")`;
  likewise `"over the write budget (<cap>)"`. Neutral message, no hint at the solution.
- `capped.count(a)` returns `{ reads, writes }` for a Proxy made by `capped` (a `WeakMap` keyed on
  the Proxy); `writes` is 0 when uncapped.
- Verified in node 24 this session: spread, `slice`, `Array.from`, `for…of`, `Object.values`,
  `JSON.stringify`, `concat` and `sort` all read every index through `get`, so a copy is charged n
  reads with no extra trap. (`structuredClone` of a Proxy throws.)
- A learner's `try/catch` can swallow the throw. The doc tells authors to also assert on
  `capped.count(a)` after the call.

## Scope

1. `assets/runtime/harness.js` PRELUDE: `capped` and `capped.count`.
2. `tests/harness.test.mjs` (vitest, via the existing `exec`): over cap → throws with the message;
   under cap → exact count; spread copy counts n reads; writes counted only with a write cap; writes
   reach `base`; `capped.count` on a non-capped value is a clear error.
3. `.claude/skills/content-format/SKILL.md`: document `capped()` in the exercise section with one
   example, and change the self-check line "Count element reads through a `Proxy`" to "use
   `capped()`"; the copy-counting bullet points out that `capped()` already charges copies, and that
   the d2b-04 method charge is only for "no copying" rules.
4. Convert as-is: d1a-10 (two-sum), d1b-17, d1b-10, d1b-18 (O(log n) tests), d2b-10 (dedupe, write cap). d2b-04/11 stay.
   `npm run check` stays green; if any conversion changes what a test accepts, revert that one and
   say so. Failure messages change from "read N elements, expected <= C" to the budget error; the
   prompts already state the bounds.

## Constraints

- `harness.js` must import cleanly in node (no browser globals).
- Overlap with #18 (stepper kinds build, other worktree) is `content-format` only; whichever merges
  second rebases. Don't touch their worktree or ports.

## Left to the builder

- Exact code of the traps and the shape of the tests.
