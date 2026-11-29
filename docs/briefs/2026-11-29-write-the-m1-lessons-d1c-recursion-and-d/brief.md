summary: Write d1c (recursion and the call stack) and d1d (testing against an oracle) through add-lesson, one at a time, and log each lesson's token cost against the #10 baseline to check the #19 and #20 savings.

# #16 Write the M1 lessons d1c and d1d

No new R&D: what each lesson teaches is settled in the #6 course plan
([educator.md, M1](../2026-11-27-curriculum-research-for-one-subject/educator.md)); the pipeline and its
cost baseline come from #10 ([brief](../2026-11-27-measure-the-cost-of-one-lesson-today/brief.md)), #19
([brief](../2026-11-28-author-proves-exercise-caps-against-wron/brief.md)) and #20
([brief](../2026-11-28-leaner-lesson-orchestration-one-gates-sc/brief.md)).

## What to write

| id | lesson | after | the learner can |
|---|---|---|---|
| d1c | Recursion and the call stack | d1a | trace a recursion on the stack, write base case + progress, and convert deep recursion to a loop (the JS stack overflows at about 12k frames) |
| d1d | Testing against an oracle | d1b | test a fast function against a slow obviously-correct one on random inputs, and shrink a failing case. Every later exercise and find-the-bug relies on this |

Both go in `src/dsa/foundations/` and in the manifest's M1 section after d1b. The ids are free: #10's
two-pointers lesson became d2b.

## How (builder)

- Use the **add-lesson** skill: content-author → `npm run lesson -- <id>` → content-reviewer → index.
  **One lesson at a time**, d1c first. Do not run them in parallel.
- **Concept map (#5):** add-lesson now requires `assets/concepts.json` to be updated. d1c and d1d are
  already there as `planned` entries (`dsa.recursion`, `dsa.oracle-testing`); turn them into written
  entries with blocks and checks. `npm run validate` fails on an unmapped lesson.
- **Caps (#19):** for every counted cap, the author's report lists the three wrong variants and their
  counts. If #29's `capped()` is merged before the author starts, use it; otherwise paste the Proxy as
  today (no waiting).
- **Visuals:** stepper kinds today are queue/chain/timeline/array. A call stack fits the existing
  kinds; don't wait for #18's tree kind. If d1c really needs a recursion tree, note it in `gaps` for a
  later revision; no site change on this card.
- **Measure:** log tokens per step and wall time for each lesson, the way #10 did
  (`docs/agents/test-engineer/reports/10-lesson-cost-baseline.md`). Report: total per lesson vs
  ~0.5M weighted, and whether the fix loop / re-review was empty (the #19 bet).

## Done means

Per lesson: `npm run check` clean, content-reviewer with no BLOCKING findings, `INDEX.md` refreshed,
`concepts.json` updated, cost line written in the build's report.

## Trade-offs

- Running them in sequence takes longer, but the d1c number tells us whether the cheaper pipeline
  worked before d1d spends the same again.

## Still open

- If d1c costs more than the #10 baseline, stop before d1d and report on the card.
