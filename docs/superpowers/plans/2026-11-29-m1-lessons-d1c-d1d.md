summary: Card #16 plan: run add-lesson for d1c, measure it against #10's 283k subagent baseline, and only if it passes run d1d the same way; four tasks per lesson, ending in a cost report on the branch.

# M1 lessons d1c and d1d Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two checked M1 lessons (d1c recursion, d1d oracle testing) written through add-lesson in sequence, plus a cost report comparing the run with #10.

**Architecture:** The executor is the add-lesson **orchestrator**: it edits the manifest, writes the author brief, spawns `content-author` and `content-reviewer`, runs the gates, pastes the INDEX line and measures. It never writes lesson content. The lesson content and `concepts.json` edits come from `content-author`. The "tests" for each task are the gates (`npm run lesson -- <id>`), the reviewer's verdict and the cost numbers.

**Tech Stack:** Markdown lesson sources (content-format skill), node 24, `npm run lesson|check|test`, Playwright Chromium for smoke, Python 3 for the token sums.

**Spec:** `docs/superpowers/specs/2026-11-29-m1-lessons-d1c-d1d-design.md` (read it first; it holds the lesson contents and the failure branches).

## Global Constraints

- One lesson at a time, d1c first. d1d starts only if d1c passes the go/no-go (Task 4).
- At most two fix loops per lesson. BLOCKING still open after loop 2 → stop, report on the card, d1d waits for Pouyan.
- Stop rule: d1c's subagent steps (author + checks + reviewer + fix loops + re-reviews) > **283k weighted** → commit d1c, report on the card, d1d waits.
- Weights: input 1, cache write 1.25, cache read 0.1, output 5. Sum `message.usage` once per unique message id. Never use the harness's `subagent_tokens`.
- No site/runtime/build/gate changes. Missing visuals go in the lesson's `gaps` frontmatter.
- Smoke: `CHROME=$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`.
- Don't touch the worktrees `stepper-kinds-for-trees-graphs-a` and `capped-helper-read-budget-proxy`, and don't take port 8080 (no server is needed).
- Subagents have no Skill tool: tell them to read `.claude/skills/content-format/SKILL.md` directly. They read sources, not generated HTML.
- Every random generator in a test fence is seeded (no bare `Math.random` in graded tests).
- Nothing is merged to `main` in this plan. One commit per lesson, plus the report commit.
- Commit message trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Seeded tests that are still flaky** (a seed that changes per run, or timing-dependent asserts): Task 2 and Task 6 run `npm run lesson` three times and require identical results.
2. **The deep-recursion `complete` exercise hits the 3 s snippet timeout or a browser stack limit that is lower than node's:** Task 2 has the reviewer check that the test depth overflows the recursive version in node *and* that the explicit-stack solution finishes in well under 1 s; the playground prints the measured limit instead of hard-coding 12.5k.
3. **`findCounterexample` tests accept an input that doesn't really fail:** Task 6 has the reviewer confirm the tests re-run `fast` and `slow` on the returned input and assert they differ, and that a correct `fast` gives `null`/`undefined` (whatever the author documents).
4. **A shrinker that mutates its input or returns a case that no longer fails:** Task 6 has the reviewer check the tests assert the original input is unchanged and the shrunk case still fails.
5. **d1d quietly needs d1c** (a recursive oracle or shrinker in the reference solution): Task 6 has the reviewer check that d1d's prose, solutions and tests use only loops and what d1a/d1b teach.

---

### Task 0: Set up and record the baseline

**Files:**
- Create: `$SCRATCH/usage.py`, `$SCRATCH/split.py` (`$SCRATCH` = this session's scratchpad), copied verbatim from `docs/agents/test-engineer/reports/10-lesson-cost-baseline.md` § Snippets.
- Create: `$SCRATCH/timeline.txt` (ISO timestamps of each step's start/end; appended as you go).

**Interfaces:**
- Produces: `usage.py <jsonl>` and `split.py <jsonl> <iso>...` for Tasks 4, 8; `timeline.txt` with lines `<iso> <lesson> <step> start|end`.

- [ ] **Step 1:** Check whether #29 is on `main`: `git -C /home/admin/projects/tutor-agent grep -n "capped" main -- assets/runtime/harness.js`. Empty → d1c pastes the Proxy. Note the result in `timeline.txt`.
- [ ] **Step 2:** Run `CHROME=… npm run check` and `npm test` on the clean branch. Expected: both exit 0. If not, stop and report (the branch is broken before any lesson work).
- [ ] **Step 3:** Write `usage.py` and `split.py`; run `python3 $SCRATCH/usage.py` on any existing jsonl to confirm it prints a `total(...)` line.
- [ ] **Step 4:** Record the orchestrator's starting context: the `cache_read_input_tokens + cache_creation_input_tokens + input_tokens` of the session's latest assistant message in `~/.claude/projects/-home-admin-projects-tutor-agent--worktrees-write-the-m1-lessons-d1c-recursi/<this session id>.jsonl`. Write it to `timeline.txt`. No commit.

### Task 1: d1c source written by content-author

**Files:**
- Modify: `assets/manifest.js` (Foundations section: add after d1b `{ id: "d1c", file: "d1c-recursion.html", title: "Recursion and the call stack", minutes: 35 }`; reword the section `intro` to cover recursion and testing, e.g. "How to measure an algorithm, how recursion runs on the stack, and how to test it against an oracle.")
- Create (by the author): `src/dsa/foundations/d1c-recursion.md`
- Modify (by the author): `assets/concepts.json` (`dsa.recursion`: drop `planned`, add blocks/checks/probes)

**Interfaces:**
- Produces: the author's report with (a) block list, (b) one cap-proof line per capped exercise (#19 format), (c) the finished INDEX.md line, (d) any `gaps`. Keep the author's agent id for SendMessage in Task 2.

- [ ] **Step 1:** Edit the manifest. Run `npm run validate`. Expected: FAIL naming the missing source for d1c (proves the entry is live).
- [ ] **Step 2:** Append `<iso> d1c author start` to `timeline.txt`. Spawn `content-author` with this brief (≤ 8 lines, from the spec § d1c):

```
id d1c, "Recursion and the call stack", src/dsa/foundations/d1c-recursion.md (in manifest). Read .claude/skills/content-format/SKILL.md first.
Goals: (1) trace a recursion on the stack (frames push/pop, returns flow back); (2) write base case + progress, spot one that's missing or makes no progress; (3) convert deep recursion to a loop with an explicit stack (V8: no TCO, ~12.5k frames on node 24; measure, don't hard-code, in the playground).
Stepper: the call stack for fact(4) or sum(arr,i) (array or timeline kind). Exercises: predict (print before/after the call), fix (base case), complete (explicit stack at a depth that overflows the recursion, finishing < 1 s), mcq (recursion-is-free). 4–6 recall cards.
Bridge: Python sys.getrecursionlimit() 1000 / RecursionError vs JS RangeError. No memo/DP, backtracking or trees: point ahead to d2d, d3b, d4a/d4b, d6a, d6c. A recursion tree visual → `gaps`, no site change.
Previous: d1a Big-O, d1b binary search. Update dsa.recursion in assets/concepts.json (remove planned, blocks, checks, probes for recursion-is-free).
Caps: #29's capped() is not merged — paste the counted Proxy as d1b does, and prove every cap (#19 variants, counts in the report). Seed any randomness.
Get build, validate, snippets clean (CHROME=$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run lesson -- d1c). Report: block list, cap-proof lines, gaps, and the INDEX.md line last.
```

- [ ] **Step 3:** When it returns, append `d1c author end`. Check the report has all four parts (a–d). Missing cap-proof lines for a capped exercise → SendMessage the same author to add them (counts as part of the author step, not a fix loop).

### Task 2: d1c gates and review

**Files:** none edited by the orchestrator; fixes come from the same author.

**Interfaces:**
- Consumes: the author's agent id and report from Task 1.
- Produces: reviewer verdict, finding list, number of fix loops and re-reviews (for Task 4).

- [ ] **Step 1:** Append `d1c checks start`. Run `CHROME=… npm run lesson -- d1c` three times. Expected: four `ok` lines each time, identical output. Any failure → SendMessage the author with the failing gate's output, then re-run (this is still the checks step). Append `d1c checks end`.
- [ ] **Step 2:** Append `d1c review start`. Spawn `content-reviewer` with: the d1c goals (brief line 2), the source path, the author's cap-proof lines, and these extra checks from Review Focus 2: the deep test overflows the recursive version in node and the explicit-stack solution passes in < 1 s; the playground measures the limit rather than asserting 12.5k. Append `d1c review end`.
- [ ] **Step 3:** No BLOCKING/SHOULD → go to Task 3. Otherwise fix loop: append `d1c fix1 start`, SendMessage the same author the BLOCKING+SHOULD findings, re-run Step 1's command once (expect clean), append `d1c fix1 end`, then SendMessage the **same** reviewer to re-review only those findings (`d1c rereview1 start/end`). Repeat at most once more (fix2/rereview2).
- [ ] **Step 4:** BLOCKING still open after loop 2 → go to Task 4 with outcome "failed review" (skip Task 3: d1c is committed only if Pouyan says so; write the report and stop). NITs: list them for the report, don't loop.

### Task 3: d1c index and commit

**Files:**
- Modify: `INDEX.md` (paste the author's line under `### Foundations` after d1b; header `(3 lessons)` → `(4 lessons)`)

- [ ] **Step 1:** Paste the line; if the review changed what the lesson teaches, adjust it. If the author's line is missing, run the `curriculum-indexer` skill instead.
- [ ] **Step 2:** `npm run validate` and `npm test`. Expected: both exit 0.
- [ ] **Step 3:** Commit:

```bash
git add assets/manifest.js assets/concepts.json src/dsa/foundations/d1c-recursion.md INDEX.md
git commit -m "card #16: lesson d1c (recursion and the call stack)"
```

### Task 4: d1c cost and go/no-go

**Files:**
- Create: `docs/superpowers/reports/2026-11-29-d1c-d1d-cost.md` (first line `summary: …`; fill the d1c part now)

**Interfaces:**
- Consumes: `timeline.txt`, the subagent jsonl files in `~/.claude/projects/-home-admin-projects-tutor-agent--worktrees-write-the-m1-lessons-d1c-recursi/<session id>/subagents/agent-<id>.jsonl`, the main session jsonl.
- Produces: the go/no-go decision for Task 5.

- [ ] **Step 1:** For each agent, `usage.py`; for a resumed agent (author through fix loops, reviewer through re-reviews), `split.py` with the `timeline.txt` cut points. Orchestrator: `split.py` on the main session jsonl from `d1c author start` to now.
- [ ] **Step 2:** Write the d1c table in the report, same columns as #10 (`Step | Wall | Fresh in | Cache read | Out | Weighted`), rows: author, checks, reviewer, fix loop 1/2, re-review 1/2, **subagent subtotal**, orchestrator (with starting context from Task 0 and turn count). Then the comparison lines: subtotal vs 283k; whether fix loop and re-review were empty; whether a review found a cap a wrong solution got through; NITs.
- [ ] **Step 3:** Decide: subtotal ≤ 283k **and** no open BLOCKING → GO. Otherwise NO-GO: write the reason in the report, commit it (Step 4), report on the card in one paragraph, and **stop the plan here**.
- [ ] **Step 4:** Commit:

```bash
git add docs/superpowers/reports/2026-11-29-d1c-d1d-cost.md
git commit -m "card #16: d1c cost report"
```

### Task 5: d1d source written by content-author (only on GO)

**Files:**
- Modify: `assets/manifest.js` (add after d1c `{ id: "d1d", file: "d1d-oracle-testing.html", title: "Testing against an oracle", minutes: 40 }`)
- Create (by the author): `src/dsa/foundations/d1d-oracle-testing.md`
- Modify (by the author): `assets/concepts.json` (`dsa.oracle-testing`)

**Interfaces:**
- Produces: same four-part author report as Task 1 (a fresh author agent).

- [ ] **Step 1:** Re-run Task 0 Step 1 (is `capped()` on `main` now?). If yes: `git rebase main`, re-run `npm run check`, and tell the author to use `capped()`; d1c keeps its pasted Proxy.
- [ ] **Step 2:** Edit the manifest; `npm run validate` → expected FAIL naming the missing d1d source.
- [ ] **Step 3:** Append `d1d author start`. Spawn a new `content-author` with this brief, adding at the end any lesson the d1c review taught (one line, e.g. a recurring finding):

```
id d1d, "Testing against an oracle", src/dsa/foundations/d1d-oracle-testing.md (in manifest). Read .claude/skills/content-format/SKILL.md first.
Goals: (1) test a fast function against a slow obviously-correct oracle on seeded random inputs (Math.random can't be seeded: a small PRNG such as mulberry32); (2) generators that hit edges (empty, 1 element, duplicates, small value range); (3) shrink a failing case: small sizes first, then a greedy remove-one shrinker.
Examples on d1b's lower bound vs a linear scan. d1d needs only d1a/d1b: no recursion anywhere (prose, solutions, tests).
Exercises: complete findCounterexample(fast, slow, gen, seed) (tests: buggy fast → returned input really fails, re-checked by the tests; correct fast → none); complete greedy shrinker (tests: still fails, ≤ known minimum, input not mutated); fix tag="AI code review" + mcq (find-the-bug with the harness); mcq (examples-prove-correctness). 4–6 recall cards. Mention fast-check/Hypothesis as the production tools.
Previous: d1a, d1b, d1c recursion. Update dsa.oracle-testing in assets/concepts.json (remove planned, blocks, checks, probes for examples-prove-correctness).
Caps: paste the Proxy (or capped() if told), prove every cap (#19), counts in the report. Seed all randomness.
Get build, validate, snippets clean (CHROME=$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run lesson -- d1d). Report: block list, cap-proof lines, gaps, and the INDEX.md line last.
```

- [ ] **Step 4:** Append `d1d author end`; check the four report parts as in Task 1 Step 3.

### Task 6: d1d gates and review

Same steps as Task 2 with `d1d` in place of `d1c`, and these reviewer extras instead of Review Focus 2: Review Focus 3, 4 and 5 (returned counterexample re-checked by the tests; shrinker doesn't mutate and its result still fails; no recursion in d1d).

### Task 7: d1d index and commit

Same as Task 3 for d1d: the line goes after d1c, header `(4 lessons)` → `(5 lessons)`, commit message `card #16: lesson d1d (testing against an oracle)`, files `assets/manifest.js assets/concepts.json src/dsa/foundations/d1d-oracle-testing.md INDEX.md`.

### Task 8: d1d cost, final checks, report

**Files:**
- Modify: `docs/superpowers/reports/2026-11-29-d1c-d1d-cost.md`

- [ ] **Step 1:** Measure d1d as in Task 4 Steps 1–2 and add its table. No stop rule for d1d; still report subtotal vs 283k and total vs about 0.5M.
- [ ] **Step 2:** Add a closing section: both lessons side by side; was the #19 bet right (fix loop and re-review empty?); the #20 effect (orchestrator turns and weighted per turn vs #10's 25 turns / 286k); a recommendation on skipping re-review when there is no BLOCKING (the open point in #19's brief). Update the `summary:` line with the two totals.
- [ ] **Step 3:** `CHROME=… npm run check` and `npm test`. Expected: both exit 0.
- [ ] **Step 4:** Commit:

```bash
git add docs/superpowers/reports/2026-11-29-d1c-d1d-cost.md
git commit -m "card #16: d1d cost and run report"
```

- [ ] **Step 5:** Report to Pouyan: lesson block lists, check results, reviewer verdicts and fixes, NITs, the two cost lines, and the report path. Don't merge.
