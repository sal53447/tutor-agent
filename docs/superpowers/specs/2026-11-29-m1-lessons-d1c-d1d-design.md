summary: Card #16 design: write d1c (recursion and the call stack) and then d1d (testing against an oracle) through add-lesson, in that order, with no site changes; the cost of each run is measured the way #10 did it, and the go/no-go for d1d is judged on author + reviewer + fix loops against #10's 283k.

# M1 lessons d1c and d1d (card #16)

Status: for Pouyan's review · 2026-11-29 · branch `write-the-m1-lessons-d1c-recursi` · size: project (two lessons + a cost report)

Input: [brief](../../briefs/2026-11-29-write-the-m1-lessons-d1c-recursion-and-d/brief.md), the
#6 course plan ([educator.md §1, M1](../../briefs/2026-11-27-curriculum-research-for-one-subject/educator.md)),
the interview-ready revision #17 ([brief](../../briefs/2026-11-27-educator-revises-m4-and-m7-for-the-inter/brief.md)),
and the pipeline cards #10, #19 and #20.

## Why

- **For the learner:** d1c and d1d finish M1. d1c is the prerequisite for linked lists, merge sort,
  trees, DFS and backtracking. d1d gives the learner the habit every later exercise and
  find-the-bug assumes: prove a fast function against a slow, obviously correct one. The course
  goal is **interview-ready** (#15/#17), which leaves M1 as planned and drops the `wlog` project
  from d1d.
- **For the pipeline:** this is the first real lesson run since #19 (the author proves its caps)
  and #20 (`npm run lesson`, the author returns its INDEX line). The d1c number tells us whether
  the cheaper pipeline worked before d1d spends the same again.

## Goals

1. **d1c, "Recursion and the call stack"** (after d1a). The learner can trace a recursion on the
   stack, write a base case plus progress, and convert deep recursion to a loop. Facts: the JS
   stack overflows at about 12.5k frames on node 24, and V8 has no tail-call optimisation.
2. **d1d, "Testing against an oracle"** (after d1b). The learner can test a fast function against
   a slow, obviously correct one on seeded random inputs, and shrink a failing case to a small one.
3. Per lesson: `npm run check` clean, `content-reviewer` with no BLOCKING findings, `INDEX.md`
   refreshed, `assets/concepts.json` updated, and a cost line in the report.
4. A cost report that answers the brief: weighted tokens and wall time per step, compared with #10,
   and whether the fix loop and re-review were empty (the #19 bet).

## Non-goals

- No site, runtime, build or gate changes. If a lesson needs a visual that doesn't exist (e.g. a
  recursion tree), the author notes it in the lesson's `gaps` frontmatter.
- No shared `stress()` / oracle helper in the harness prelude. d1d teaches the learner to write
  one. A shared helper for later lessons is a possible future card, like #29's `capped()`.
- No memoisation or DP (d6c), no backtracking (d6a), no tree recursion (d4b). d1c only points
  ahead to them.
- No `wlog` milestone in d1d (dropped by #17).
- No other M2+ lessons.

## Anti-goals (failure even if the gates pass)

- Running d1c and d1d in parallel, or starting d1d when d1c fails the stop rule below.
- Caps that a brute force or a copy-then-brute-force solution gets through: #19's proof lines are
  required for every counted cap.
- Graded random tests that pass or fail depending on the run. Every random generator in a test
  fence is seeded.
- Examples or tests in d1d that need recursion knowledge beyond d1b (d1d's prerequisite is d1b,
  not d1c). Keeping d1d independent of d1c lets either be studied first.
- Lesson HTML written by hand, or content written by the orchestrator instead of
  `content-author`.

## Constraints

- **Cost rules** (CLAUDE.md, add-lesson): one lesson at a time, d1c first. At most two fix loops
  per lesson. Agents read sources, not generated HTML.
- **Other builds running:** `stepper-kinds-for-trees-graphs-a` and `capped-helper-read-budget-proxy`
  have their own worktrees. Don't touch their files, and don't use port 8080 if one of them is
  serving. The gates (`npm run lesson`) don't need a server.
- **#29 not merged:** `capped()` doesn't exist on this branch. Paste the counted Proxy into the
  test fences as d1b does. If #29 is merged to `main` before the author starts, rebase and use
  `capped()`. Don't wait for it.
- **Smoke on dev:** no Google Chrome. Use
  `CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`.
- **Concept map:** `dsa.recursion` and `dsa.oracle-testing` exist as `planned: true` entries.
  `npm run validate` fails on an unmapped lesson.
- **Ids are permanent:** d1c and d1d are free (#10's two-pointers lesson became d2b).

## Approaches

| approach | trade-off | verdict |
|---|---|---|
| **add-lesson, d1c then d1d, in sequence** | slower than parallel, but the d1c cost decides whether d1d runs, and the d1c review improves the d1d brief | **chosen** (the brief requires it) |
| run both lessons in parallel | faster, but breaks the stop rule and the cost rules | rejected |
| wait for #18's tree stepper to draw recursion trees in d1c | prettier, but blocks on another card; a call stack fits today's `array`/`timeline` kinds | rejected (brief: note it in `gaps`) |
| a property-testing library (fast-check) in d1d | real-world tool, but exercises run in a sandbox without imports, and in an interview you write the stress test by hand | rejected; mention it in prose as the production tool |

**Stop-rule measurement (Pouyan chose A):** judge d1c on the steps that don't depend on the
orchestrator's starting context: **author + checks + reviewer + fix loops + re-reviews**, against
#10's **283k weighted** (150k + 70k + 33k + 30k). The orchestrator's tokens are reported
separately, with its starting context and turn count, because this session carries the design and
plan conversation that #10's orchestrator did not. If d1c's subagent steps come to more than 283k,
stop before d1d and report on the card.

## What each lesson contains

These are the author's brief (add-lesson step 0) in more detail. The author decides block order,
wording, exact numbers of exercises and cards, and may add blocks. All of these are calls I made
and Pouyan accepted as a set.

### d1c: Recursion and the call stack

- Source: `src/dsa/foundations/d1c-recursion.md`. Manifest:
  `{ id: "d1c", file: "d1c-recursion.html", title: "Recursion and the call stack", minutes: 35 }`.
- **Concepts:** a call is a frame (arguments, locals, return address); recursion = base case +
  progress towards it; the stack unwinds in reverse order.
- **Stepper:** the call stack for a small recursion (e.g. `sum(arr, i)` or `fact(4)`), frames
  pushed and popped, with return values flowing back. `array` or `timeline` kind, the author picks.
- **Bridge (Python):** Python's `sys.getrecursionlimit()` is 1000 frames and raises `RecursionError`;
  V8's limit depends on frame size (about 12.5k simple frames on node 24) and throws `RangeError:
  Maximum call stack size exceeded`; neither has tail-call optimisation. Numbers checked by
  running node.
- **Playground:** measure the stack depth limit in the page (the browser's number may differ from
  node's; the prose says so).
- **Exercises (graded):**
  - `predict`: the order of output lines from a recursion that prints before and after its call.
  - `fix`: a recursion with a missing or unreachable base case, or a step that makes no progress.
  - `complete`: convert a deep recursion (e.g. sum of a 100k-element linked chain, or a depth-first
    walk) to a loop with an explicit stack; tests run it at a depth that overflows the recursive
    version.
  - `mcq`: what the misconception `recursion-is-free` gets wrong.
- **Recall cards:** about 4–6 (frame contents, the overflow limit and error, base case + progress,
  convert to an explicit stack).
- **Points ahead to:** d2d (linked lists), d3b (merge sort), d4a/d4b (trees), d6a (backtracking),
  d6c (memo).

### d1d: Testing against an oracle

- Source: `src/dsa/foundations/d1d-oracle-testing.md`. Manifest:
  `{ id: "d1d", file: "d1d-oracle-testing.html", title: "Testing against an oracle", minutes: 40 }`.
- **Concepts:** the oracle (slow, obviously correct: linear scan, brute force over all pairs, a
  sort); seeded random inputs (`Math.random` can't be seeded, so a small PRNG such as mulberry32);
  generators that cover edges (empty, one element, duplicates, small value ranges); shrinking.
- **Examples:** built on binary search from d1b (lower bound vs a linear scan), so they need
  nothing beyond d1b.
- **Shrinking, two ways:**
  1. try small sizes first (n = 0, 1, 2, … before n = 1000): the interview habit;
  2. a greedy shrinker that removes one element at a time while the case still fails.
- **Exercises (graded):**
  - `complete`: write `findCounterexample(fast, slow, gen, seed)` (exact name and signature are the
    author's call). Tests pass it a buggy `fast` and expect a failing input that really fails; they
    pass it a correct `fast` and expect none.
  - `complete`: write the greedy shrinker; tests check the result still fails and is no larger than
    a known minimum for the planted bug.
  - `fix` with `tag="AI code review"` + `mcq`: an AI-written function that passes its examples;
    the learner finds the counterexample with the harness and fixes the code (the find-the-bug
    pattern from d1b-18..21).
  - `mcq` on the misconception `examples-prove-correctness`.
- **Prose mention:** property-based testing libraries (fast-check in JS, Hypothesis in Python, which
  the learner may know) do this in production; the lesson builds the core by hand.
- **Recall cards:** about 4–6.

### Concept map

For each lesson the author turns the `planned` entry in `assets/concepts.json` into a written one:
remove `planned`, list the blocks that teach the concept, the exercises and cards that check it,
and add the probes for the existing misconceptions (`recursion-is-free`,
`examples-prove-correctness`). The author may add misconceptions it finds (e.g. "the base case is
always n == 0").

## The run, per lesson

As in the add-lesson skill:

1. Brief (≤ 8 lines) from the section above.
2. Manifest entry.
3. `content-author` writes the source and gets build, validate and snippets clean. Its report has
   one cap-proof line per capped exercise (#19) and ends with the INDEX.md line (#20).
4. `CHROME=… npm run lesson -- <id>`. Failures go back to the same author.
5. `content-reviewer` with the goals, the source path and the cap-proof lines. BLOCKING/SHOULD go
   back to the same author; at most two fix loops; NITs are reported, not looped on.
6. Paste the INDEX line and update the M1 header counts.
7. Measure, write the cost line, and check the stop rule (d1c only).

Then the full `npm run check` and `npm test` before merging.

### Failure branches and merging (my calls)

- **BLOCKING findings still open after the second fix loop:** the two-loop cap wins. Stop, report
  the open findings on the card, and don't start d1d until Pouyan says so. This counts as a d1c
  failure for the go/no-go, just like the 283k stop rule.
- **d1c trips the 283k stop rule but passes its gates and review:** commit d1c on this branch
  anyway (it is good content), report on the card, and don't start d1d. Pouyan decides whether
  d1d goes ahead.
- **Merging:** both lessons and the cost report stay on this branch. Nothing is merged to `main`
  as part of this work; that happens at the end of the card, through Pouyan's usual finish step.
  Commit once per lesson, so d1c is a clean point to stop at.
- **#29's `capped()`:** check `main` once, when each lesson's author starts. If it's there for
  d1d but wasn't for d1c, d1d uses it and d1c keeps its pasted Proxy (moving existing lessons to
  `capped()` is #29's or a later card's job, and doing it here would muddy d1c's cost numbers).

## Measurement and the report

- **Method:** #10's transcript sums
  ([report](../../agents/test-engineer/reports/10-lesson-cost-baseline.md), `usage.py` /
  `split.py`). Sum `message.usage` once per unique message id from the subagent jsonl files; split
  resumed agents by timestamp; weights: input 1, cache write 1.25, cache read 0.1, output 5. Don't
  use the harness's `subagent_tokens` figure.
- **Per step:** wall time, fresh input, cache read, output, weighted, for author, checks, reviewer,
  each fix loop, each re-review, and the orchestrator (with starting context and turn count).
- **Report file:** `docs/superpowers/reports/2026-11-29-d1c-d1d-cost.md`, starting with a
  `summary:` line. One table per lesson, then a comparison with #10: subagent steps vs 283k, total vs
  about 0.5M, whether the fix loop and re-review were empty, and whether a review found a cap that
  let a wrong solution through.

## Left to the builder

- Block order, wording, the exact exercise and card counts, the stepper kind, and the read budgets
  (proved per #19).
- Whether d1c's deep-recursion exercise uses an array, a linked chain or a nested object.
- How to time the steps (timestamps from the jsonl are fine).
- Rewording the Foundations section `intro` in the manifest ("How to measure an algorithm, and the
  first one worth measuring.") so it also covers recursion and oracle testing.
- Whether to also refresh `INDEX.md` with `curriculum-indexer` (only if the author's line is
  missing).
