summary: The educator and I agree on the concept-map checks, and the PoC in the lab clone implements all of them. It is a pure `checkConcepts()` called from validate.mjs that reads block and card ids through build.mjs `lessonFacts`, with 19 vitest tests. The educator's real file (23 concepts, d1a/d1b/d2b) gives 0 errors and 1 expected warning. Each kind of seeded fault is caught. The check adds about 14 ms to validate; `npm run validate` stays at 0.35–0.40 s.

# Concept map checks for validate.mjs (#5, test engineer)

## Question

What should `scripts/validate.mjs` check in the concept map (`assets/concepts.json`, one file for all courses)? I was asked to prove the checks with a PoC and timings.

## Format (agreed with the educator on the card thread)

```json
{ "version": 1, "concepts": [
  { "id": "dsa.binary-search", "title": "…", "summary": "…",
    "status": "assumed",                      // optional: prior knowledge, taught by no lesson
    "prerequisites": ["dsa.loop-invariant"],
    "taught": [ { "lesson": "d1b", "level": "implementation",
                  "blocks": ["d1b-04"], "checks": ["d1b-10", "d1b-15#3"] },
                { "lesson": "d4b", "level": "intuition", "planned": true } ],
    "misconceptions": [ { "id": "mid-overflow", "belief": "…", "fix": "…", "probes": ["d1b-12"] } ] } ] }
```

- The course is the id prefix (`dsa.` maps to `topics[].id`). There is no `course` field that could drift.
- The level sits on each (concept, lesson) pair. The three levels live in code, like the block types.
- `planned: true` marks a lesson that isn't written yet. Without it, typos (`d1z`) and plans look the same.
- `status: "assumed"` marks prior knowledge (`maths.logarithm`). That is how a DSA concept can point at maths before a maths course exists, and the id stays the same when the course arrives.
- Prerequisite lists are explicit ("(all above)" is not allowed). The map is the one source; lessons don't repeat it in their frontmatter. Concept ids are permanent.

## The checks

**Errors** (validate exits 1):

1. Shape: `version: 1`; id matches `<course>.<slug>`; title and summary are present; the arrays are arrays; `status` is `"assumed"` or absent.
2. Duplicate concept id.
3. The id prefix names a manifest course, unless the concept is `assumed`.
4. Every prerequisite exists (in any course), and no concept lists itself.
5. No prerequisite cycle. Each cycle is reported once, with its path: `a → c → b → a`.
6. A concept is taught by at least one lesson or is `assumed`. An `assumed` concept has `taught: []`.
7. Taught entries: the level is known; a lesson appears only once per concept; a non-planned lesson is in the manifest; a planned entry lists no blocks or checks; a written entry has at least one block.
8. Blocks, checks and probes exist in that lesson. `blocks` are any block ids. `checks` and `probes` are exercise ids or recall card keys (`<block>#i`). All of them come from build.mjs `lessonFacts`, so there is one parser and the card keys are the same keys progress is saved under.
9. Misconceptions are objects with a slug `id` that is unique within the concept, plus `belief` and `fix`.
10. Every manifest lesson teaches at least one concept. This is what forces add-lesson to update the map.
11. Order within a course: a prerequisite is first taught no later than the first lesson that needs it (the same lesson is fine). Across courses there is no order check, because topic order in the manifest is not a learning order. A prerequisite from another course only has to exist.

**Warnings:**

- `planned` on a lesson that is already in the manifest. d2b exists, but sliding window still has to be written into it (the #10 brief), so the flag is legitimate for now but shouldn't be forgotten.
- A prerequisite that no written lesson teaches yet (it is only planned).
- A concept taught but never checked by an exercise or card.
- An exercise or card that no concept claims (a probe counts as a claim).
- A lesson that teaches a concept from another course.

## What I measured

On the dev server (AMD EPYC-Milan, 4 cores, node 24.22.1), in `~/lab/tutor-agent/5/clone`. The clone holds the educator's d2b source and a lab-only manifest entry for it, because d2b is not committed on its branch yet.

| | result |
|---|---|
| educator's real file (23 concepts) against d1a, d1b, d2b | 0 errors, 1 warning (sliding window still planned in d2b) |
| `npm run validate`, 3 runs: before / after | 0.33–0.37 s / 0.35–0.40 s |
| the concept check inside validate (reads and parses 3 sources) | 14 ms, steady over 3 runs |
| `checkConcepts()` alone on synthetic maps, median of 7 | 500 concepts: 2.2 ms · 5,000: 30 ms · 20,000: 74 ms |
| `tests/concepts.test.mjs`: 19 tests, one per rule, cycle and order included, plus the real file | 21–30 ms of test time, about 0.35 s wall |
| full vitest suite | 96 passed, 2 failed, both expected (next section) |
| seeded faults through the CLI (block not in the lesson, a concept block used as a check, an assumed concept that is taught, a misconception without a fix, a prerequisite taught later) | each one reported with its own message |
| educator's regex parser compared with build.mjs (`div/x.md` in the lab) | the regex silently drops `:::exercise #01`, which build.mjs accepts; that's why the checker reuses `lessonFacts` |

### Re-run on the educator's final file

The PM asked for this after `educator.md` landed. The final file, `docs/agents/educator/reports/5-artifacts/concepts.json` (23 concepts, 27 misconceptions, 2 assumed), is byte-identical to the file tested above. Over 3 runs on the clone: 0 errors, the same 1 warning (sliding window still planned in d2b), and 19 of 19 tests pass. The machine was busy during this run (load average 11.8 on 4 cores): the check took 29–59 ms and `npm run validate` 0.72–0.88 s. Everything slowed down by the same factor of about 2, so the quiet-machine figures above (14 ms, 0.35–0.40 s) stand.

**Second re-run (PM request), on `~/lab/tutor-agent/5/concepts.json`, with A–D and both agreed changes.** With d1a, d1b and d2b (d2b taken from the educator's lab copy, since the #10 branch has no committed d2b yet): 0 errors and 1 warning (sliding window still planned in d2b), in 13 ms. With d1a and d1b only (today's main): 8 errors, all pointing at d2b (2 taught entries and 6 probes). So `concepts.json` must land in the same merge as d2b, or after it.
**The educator's 8 seeded faults each give exactly 1 error** in my checker (`~/lab/tutor-agent/5/tools/faults.mjs`): cycle, unknown prerequisite, missing block, a concept block used as a check, out of order, missing `planned`, unknown prefix, duplicate.

## Recommendation: what to build

Code to copy is in `~/lab/tutor-agent/5/clone`:

- `scripts/lib/concepts.mjs`: the pure `checkConcepts(map, lessons, courseIds, factsById)`, about 170 lines with no new dependency.
- `scripts/validate.mjs`: a new section 1b after the manifest checks. It imports `lessonFacts`, builds `factsById` and prints the problems under `assets/concepts.json`.
- `scripts/build.mjs`: `lessonFacts` also returns `blockTypes` (`{"d1b-04": "concept", …}`), one line.
- `tests/concepts.test.mjs`: 19 tests.
- **Also update `tests/portal.test.mjs`.** It compares the `lessonFacts` output with `toEqual`, so the new `blockTypes` field fails it until the expected object gets the field. (The other failing test in the clone, `manifest.test.mjs` with 60 vs 90 minutes, comes from my lab-only d2b manifest entry and goes away with the real d2b merge.)
- `assets/concepts.json`: the educator's file, copied at `~/lab/tutor-agent/5/concepts.agreed.json`.

**The PM's "is `blocks[]` worth it on day one" decision:** the PoC currently makes `blocks` required (error when empty) and `checks` optional (warning when empty). The educator's smallest day-one option is the reverse: `checks` required, `blocks` optional but validated when present. Swapping them is two lines in `concepts.mjs` plus two test expectations. The final file has both on every written entry, so it passes either way.

Tiers: all of it runs on every change (milliseconds). Nothing here needs a slower tier.

## Open risks

- Concept ids should be permanent, but validate can't see a rename, only the broken references it leaves (check 4). Catching renames would need a git-diff check, which needs its own card if wanted.
- validate now imports build.mjs, about 50 ms, which loads the renderer's libraries. If that ever matters, `parseSource` and `lessonFacts` can move to `scripts/lib/source.mjs` (a site-builder task).
- Not checked: whether a lesson's text really teaches its concepts, and misconception quality. Those are content-reviewer judgement. Redundant transitive prerequisites aren't checked either; that would only be noise.
- Cycle detection is recursive. A single prerequisite chain thousands of concepts deep would overflow the stack, which is not realistic for a hand-written map.
- The "claimed by no concept" warning will be loud until every lesson's exercises and cards are mapped. That's intended, but if it gets ignored it becomes noise. Promote it to an error once M1 is fully mapped.
