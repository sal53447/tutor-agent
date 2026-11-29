summary: Add a capped() read/write-budget Proxy to the shared test harness so exercises stop pasting their own; it always caps (throws past the budget) because uncapped counting is too slow. Small site-builder card.

# #29 capped() helper: read-budget proxy in the test harness

No advisors on this card: the need and the measurements come from #17
([brief](../2026-11-27-educator-revises-m4-and-m7-for-the-inter/brief.md), F3 and "How a problem is
graded") and #19's cap rule ([brief](../2026-11-28-author-proves-exercise-caps-against-wron/brief.md)).

## The answer

Graded exercises prove complexity with a read budget: the input array is wrapped in a `Proxy` that
counts index reads. Today every lesson pastes its own Proxy (d1a, d1b ×4, d2b ×3), each with its own
regex for what counts as an index. The 42 problems of the sets (#32–#35) would paste it 42 more
times. Put one helper in the harness prelude instead.

Measured in #17 (node 24): with a cap, brute-force two-sum at n = 5000 fails in 13 ms and the hash
version passes in 5 ms. **Without** a cap, counting took 951 ms at n = 2000, close to the 3 s
timeout. So the helper always caps.

## Scope (builder)

1. `assets/runtime/harness.js` PRELUDE (shared by the browser sandbox and `run-snippets`): a
   helper available to every test fence, roughly
   `const a = capped(base, { reads: 4 * n, writes?: k })`. It returns a Proxy over `base` that
   counts integer-index reads (and writes, if a write cap is given) and **throws** a neutral error
   ("over the read budget") the moment the cap is passed, plus a way to read the counts afterwards
   (e.g. `a[capped.reads]` or a returned counter object; builder's choice, keep it one line to use).
   - What counts as an index read must be one rule, matching the existing lessons: integer keys
     `0..length-1`. Decide and document whether out-of-range keys count (d1b-NN uses a separate
     "bad index" check).
   - `length`, iteration and spread: spread/`slice`/`Array.from` read every index through the Proxy,
     so a copy-then-scan is caught (this is the #19 "copy then brute force" variant). Add a test
     for it.
2. vitest for the helper: cap reached → throws; under cap → counts right; spread copy counts n reads;
   writes counted only when a write cap is set.
3. `content-format`: document `capped()` in the exercise section and in the self-check line about
   Proxies ("count element reads through a Proxy" → "use `capped()`"), with one example.
4. Optional, only if it stays mechanical: switch the existing pasted Proxies in d1a/d1b/d2b to
   `capped()`. Gates must stay green (`npm run check`). If any conversion changes what a test
   accepts, leave that one as it is and say so.

## Trade-offs

- A cap that throws stops a correct-but-wasteful solution early with a clear message; that is what
  the lessons want, and #19 already makes the author test it.
- It separates O(n²) from O(n log n), not n log n from n (#17). Authors still pick the budget.

## Still open

- #18 (building now) touches the runtime widgets and `content-format`, not the harness. Small overlap
  in `content-format` only; whichever merges second rebases.
