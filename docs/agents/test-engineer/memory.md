# test-engineer memory (tutor-agent)

## Facts
- [lesson-cost-baseline](notes/lesson-cost-baseline.md): one add-lesson run costs about 0.5M weighted tokens and 7½ min; the orchestrator is about half.
- [smoke-needs-chrome](notes/smoke-needs-chrome.md): smoke fails on the dev server because Chrome is not installed; the workaround is the SMOKE_CHROME env var.
- [concept-map-checks](notes/concept-map-checks.md): concept-map checks live in a pure checkConcepts() called from validate.mjs, reading block ids via build.mjs lessonFacts; about 14 ms; planned lessons need `planned: true`.

## Reports
- [10-lesson-cost-baseline](reports/10-lesson-cost-baseline.md): card #10 measured one add-lesson run (d1c): about 0.5M weighted tokens and 7½ min, with the orchestrator about half. It has the token-measuring scripts and gate timings.
- [5-concept-map-checks](reports/5-concept-map-checks.md): card #5 agreed concept-map checks (11 errors, 5 warnings) in a pure checkConcepts() using build.mjs lessonFacts; 19 tests; 0 errors on the final 23-concept file; ~14 ms in validate. Code in reports/5-artifacts.
