summary: Card #5 design: add assets/concepts.json (the educator's M1–M2 map, plus links for d1b-18..21) and a pure checkConcepts() run as validate.mjs section 1b, ported from the test-engineer's PoC; "taught but never checked" becomes an error; block types come from lessonFacts().outline, so build.mjs is untouched.

# Concept map: format, filled file, validate checks (card #5)

Status: for Pouyan's review · 2026-11-28 · branch `concept-map-format-for-concepts`
Size: small change (one card). Short design, no builder check.
Inputs: [brief](../../briefs/2026-11-27-concept-map-format-for-concepts-and-prer/brief.md) · [educator.md](../../briefs/2026-11-27-concept-map-format-for-concepts-and-prer/educator.md) (format, filled file) · [test-engineer.md](../../briefs/2026-11-27-concept-map-format-for-concepts-and-prer/test-engineer.md) (checks, PoC) · artifacts in `docs/agents/{educator,test-engineer}/reports/5-artifacts/`

## Intent

The goal is to make concepts, not just lessons, something the system can name, order and score. Mastery of a concept is the share of its `checks` passed in `progress.json`, so nothing new has to be tracked. With that, the tutor can turn a failed exercise into a named misconception plus the prerequisite to re-teach, and #11 can build learning paths at block level. The map is only useful if it stays true, so validate enforces it and add-lesson keeps it current.

## Goals

- `assets/concepts.json` exists, in the format the brief settled: `version: 1`, and concepts with `<course>.<slug>` ids, `prerequisites`, optional `status: "assumed"`, `taught[]` (lesson, level, blocks, checks, `planned`), and `misconceptions[]` (`id`, `belief`, `fix`, `probes`).
- `npm run validate` checks the map: 11 errors plus the "never checked" error below, and 4 warnings.
- The authors, the reviewer and the tutor know the map exists and what their part is.

## Non-goals

- Mastery formula, threshold or decay, and learning paths. Those belong to #11.
- Detecting concept-id renames: that needs a git-diff check and its own card.
- Listing concept ids in INDEX.md (the curriculum-indexer). It would be nice later, but it is not this card.
- Moving `parseSource`/`lessonFacts` to `scripts/lib/source.mjs`.
- Renaming the `maths` level. That happens on the card that adds a non-maths course.

## Anti-goals

- The gate starts noisy. After this card, validate on main shows exactly one concept warning: sliding window is still planned in d2b.
- A second source parser. Block ids, exercise ids and card keys all come from build.mjs `lessonFacts`.

## Approaches (the block types)

The checker needs each block's type: a `blocks[]` entry may be any block, while `checks` and `probes` must be exercises or recall cards.

1. **Derive them from `lessonFacts().outline` inside the check (chosen by Pouyan).** `outline` already gives `{id, type}` for every block. Nothing changes in build.mjs, and `tests/portal.test.mjs` needs no edit.
2. Add a `blockTypes` field to `lessonFacts`, as the brief says. It's one line, but it duplicates `outline` and portal.test's `toEqual` would have to change.
3. Move the parser to `scripts/lib/source.mjs`. It would save about 50 ms of renderer import, but it touches build, smoke and tests for no gain today.

## Decided

**Code: port the PoC** from `docs/agents/test-engineer/reports/5-artifacts/`:
- `concepts.mjs` → `scripts/lib/concepts.mjs`.
- `validate-build.diff`: take the validate.mjs hunk only (section 1b, after the manifest checks), not the build.mjs hunk.
- `concepts.test.mjs` → `tests/concepts.test.mjs`, including the test on the real repo file.

**Adjustments to the PoC:**
1. **Block types from `outline`** (approach 1). `checkConcepts` keeps its signature `checkConcepts(map, lessons, courseIds, factsById)` and reads `f.outline` to build its block→type map.
2. **"Taught but never checked" is an ERROR**, as the brief decided against the educator's view. It is judged per concept: a non-assumed concept with at least one written `taught` entry must have at least one check across all its written entries. The checks may sit in a later lesson than the one that first teaches the concept. An entry with an empty `checks[]` is fine on its own, so the PoC's per-entry warning is **removed**: it would fire on exactly the case the brief allows. Planned-only concepts are not subject to this rule.
3. Tests follow the two changes:
   - the fixture's `F()` supplies `outline` instead of `blockTypes`;
   - the "no checks warns" expectation becomes the per-concept error;
   - a new case: a concept that is unchecked in one lesson but checked in a later one passes.

**The checks after the change.**
- **Errors:**
  1. shape and version;
  2. duplicate id;
  3. the prefix is a manifest course unless the concept is assumed;
  4. prerequisites exist, and none is the concept itself;
  5. no cycles (reported with the path);
  6. every concept is taught or assumed, and an assumed concept has `taught: []`;
  7. taught entries: the level is known, the lesson appears once per concept, a non-planned lesson is in the manifest, a planned entry has no blocks or checks, a written entry has at least one block;
  8. blocks, checks and probes exist in that lesson;
  9. misconception shape;
  10. every manifest lesson teaches at least one concept;
  11. order within a course;
  12. a taught concept has at least one check.
- **Warnings:**
  - planned on a lesson that is already in the manifest;
  - a prerequisite that is only planned;
  - an exercise or card that no concept claims;
  - a lesson that teaches another course's concept.

**Data:** copy `docs/agents/educator/reports/5-artifacts/concepts.json` in full to `assets/concepts.json`. Then link d1b's find-the-bug exercises from card #9, which postdate the file (Pouyan chose this over leaving 4 warnings):
- `dsa.lower-bound`:
  - add `d1b-18` and `d1b-19` to the d1b entry's `checks`;
  - add the misconception `first-hit-is-first`. Belief: the first matching index the search hits is the first occurrence. Fix: on a match, keep searching left (`hi = mid`) until the range closes; only the boundary is the first occurrence. Probes: `d1b-18`, `d1b-19`.
- `dsa.search-on-answer`: add `d1b-20` and `d1b-21` to the d1b entry's `checks`. `isqrt` has the same shape as d1b-12.
- `dsa.binary-search`: add the misconception `shift-midpoint-safe`, next to `float-midpoint`. Belief: `(lo + hi) >> 1` is a safe, faster midpoint. Fix: `>>` converts to a 32-bit integer, so once `lo + hi` reaches 2^31 the sum wraps; use `Math.floor((lo + hi) / 2)`. Probes: `d1b-20`, `d1b-21`.

The builder words the `belief` and `fix` text to match d1b's own explanations at #18–#21. The ids and probes above are fixed.

Measured on main today, with the PoC and block types from `outline`: the copied file gives **0 errors**. It gives 5 warnings: sliding window planned in d2b, and d1b-18..21 unclaimed. After the links, only the sliding-window warning should remain.

**Text edits, one paragraph or line each:**
- `content-format` skill: a short section on the concept map. It covers:
  - the file, the entry shape, and the level defined by what the lesson's checks ask;
  - the rule that a concept has at least one check of its own;
  - block numbers are append-only.
- `add-lesson` skill: one step, "update the lesson's concept entries in `assets/concepts.json` (validate enforces it)". It goes in the author's brief and checks.
- `.claude/agents/content-author.md`: one line saying it owns the lesson's concept entries.
- `.claude/agents/content-reviewer.md`: one checklist line, "the lesson's concept entries match its goals; each written misconception has a probe, or say why not".
- `.claude/agents/tutor.md`, under "Find the material": read `assets/concepts.json`, then:
  - checks → concept;
  - probes → misconception, giving its belief and fix;
  - prerequisites → what to re-teach.
- `site-contract` skill and `CLAUDE.md`: add `assets/concepts.json` and `scripts/lib/concepts.mjs` to the load-bearing files and gates.

## Constraints

- No new dependency. Plain JSON and plain JS.
- Concept ids are permanent, like lesson ids.
- The validate cost stays in milliseconds. The PoC measured about 14 ms.
- No other build runs at the same time.

## Left to the builder

- The exact wording of the two new misconceptions and of the text edits, within the limits above.
- Whether to keep `CONCEPTS_TIMING` in validate.
- The commit split.

## Done when

- `npm test` passes, including `tests/concepts.test.mjs`. `tests/portal.test.mjs` is unchanged and still passes.
- `npm run check` is clean, and validate shows only the sliding-window concept warning.
- Each seeded fault in `docs/agents/test-engineer/reports/5-artifacts/faults.mjs` still gives exactly one error. It is run by hand once and not added to the suite.
