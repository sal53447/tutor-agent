summary: concept-map checks (card #5) are a pure checkConcepts(map, lessons, courseIds, factsById) in scripts/lib/concepts.mjs, called from validate.mjs with build.mjs lessonFacts (one parser); about 14 ms in validate; format agreed with the educator (assumed, planned, blocks/checks/probes).

- PoC code: docs/agents/test-engineer/reports/5-artifacts/ (concepts.mjs, concepts.test.mjs, validate-build.diff); report reports/5-concept-map-checks.md.
- Checks: shape, duplicate id, course prefix, unknown/self prerequisite, cycle with path, taught lesson exists or is planned (planned on an existing lesson only warns), every manifest lesson maps, no orphan concept, prerequisite order vs manifest order (same course only), foreign-course concept warns.
- #6's 41-concept draft is clean against the full 30-lesson outline as well.
