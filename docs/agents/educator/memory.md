# educator memory

## Reports
- [18-stepper-kinds](reports/18-stepper-kinds.md) — #18: M4–M6 need tree (9 lessons), graph (5), grid (DP + grid BFS, 5), all MVP; 1-D DP on array; split tree+base → graph → grid.
- [6-dsa-curriculum](reports/6-dsa-curriculum.md): DSA course plan, 7 modules / 30 lessons, warehouse-log project, concept list for #5, ~30k output tokens.
- [9-find-the-bug](reports/9-find-the-bug.md): #9 asked whether `::: exercise` can do find-the-bug on AI code. Yes: `kind=fix` + a counterexample test + an mcq. Two d1b pilots pass all gates; a `kind=bug` widget was specified for the free-text "why".
- [17-interview-ready-plan](reports/17-interview-ready-plan.md): M7 = recognition + bits + 5 timed unlabelled sets + 2 mocks (42 problems) graded by kind=complete + capped read Proxy; d4b intuition + new tree-recursion lesson; d6e cut; wlog → 2 optional; F1 timed-exercise feature.
- [8-text-subjects](reports/8-text-subjects.md): #8 philosophy/text subjects: 6 blocks work as-is; add source, locate, written (self-mark), argmap, discuss; Sonnet rubric grading consistent at ~32k input tokens/answer; text subjects lack a correctness gate.
- [5-concept-map](reports/5-concept-map.md): #5 concept-map format, filled M1–M2 (23 concepts, 0 errors), checks agreed with test-engineer, tutor/#11 demo.

## Facts
- [stepper-kinds-tree-graph-grid](notes/stepper-kinds-tree-graph-grid.md): M4–M6 need tree/graph/grid kinds (all MVP), 1-D DP on array, structure once per stepper; split tree→graph→grid.
- [concept-map-format](notes/concept-map-format.md): assets/concepts.json format agreed on #5; mastery = share of `checks` passed in progress.json.
- [llm-rubric-grading-measured](notes/llm-rubric-grading-measured.md): Sonnet rubric grading, 2 runs × 4 answers identical and matched the key; ~32k input tokens/call, mostly Claude Code context.
- [js-dsa-gotchas-verified](notes/js-dsa-gotchas-verified.md): default sort lexicographic, boolean comparator no-op, Map array keys miss, ~12.5k stack frames, shift O(n) (node 24).
- [dsa-course-shape](notes/dsa-course-shape.md): proposed DSA course d1a–d7b, `wlog` project; M4–M6 need tree/graph/table steppers. Revised for interview-ready in #17 (see report).
- [find-the-bug-in-kind-fix](notes/find-the-bug-in-kind-fix.md): find-the-bug fits `kind=fix` via a private `__ai` copy + a `counterexample` const; "explain" is only an mcq until `kind=bug`.
- [smoke-chrome-missing](notes/smoke-chrome-missing.md): smoke needs Chrome, which the dev server lacks; Playwright chromium-1255 works.
- [read-budget-proxy-grader](notes/read-budget-proxy-grader.md): capped Proxy read count fails O(n²) in ~13 ms inside today's tests; uncapped counting is too slow; can't separate n log n from n.
