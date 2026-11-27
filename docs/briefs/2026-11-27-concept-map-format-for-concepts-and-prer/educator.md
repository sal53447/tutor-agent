summary: The concept map is one file, `assets/concepts.json`: a list of concepts with `<course>.<slug>` ids, explicit prerequisites, misconceptions as objects, and a `taught` list of (lesson, level) pairs. Each pair points at the lesson's own block ids, both teaching blocks and checks (exercises and recall cards). M1–M2 is filled: 23 concepts, 27 misconceptions, 0 errors on d1a/d1b/d2b. The test-engineer and I agreed the checks on the thread. The tutor and #11 read mastery straight off progress.json through `checks`. That was shown in the lab.

# Concept map: format, M1–M2 file, use (#5, educator)

**Question.** Design the concept map: a JSON file next to `assets/manifest.js` with concept id, prerequisites, misconceptions, level and the lessons that teach it. Ids must work across courses. Deliver the format, the filled file for DSA M1–M2, and how the tutor and the learning path (#11) use it. Agree the checks with the test-engineer.

**Files.**
- Filled file: `docs/agents/educator/reports/5-artifacts/concepts.json`. Lab copy: `~/lab/tutor-agent/5/concepts.json`.
- Prototype checker: `docs/agents/educator/reports/5-artifacts/check-concepts.mjs`.
- Tutor and path demo: `docs/agents/educator/reports/5-artifacts/use-map.mjs`.
- Test-engineer's PoC (the one to implement): `~/lab/tutor-agent/5/clone`, described in `test-engineer.md`.

## 1. The format

```json
{ "version": 1,
  "concepts": [
    { "id": "dsa.lower-bound",
      "title": "Lower bound on a half-open range",
      "summary": "The first index with a[i] >= x on [lo, hi); Python's bisect_left.",
      "prerequisites": ["dsa.binary-search"],
      "taught": [
        { "lesson": "d1b", "level": "implementation",
          "blocks": ["d1b-04", "d1b-05", "d1b-06"],
          "checks": ["d1b-10", "d1b-13", "d1b-15#1", "d1b-15#2", "d1b-15#3"] } ],
      "misconceptions": [
        { "id": "exclusive-hi-minus-one",
          "belief": "The else branch in lower bound should be hi = mid - 1.",
          "fix": "mid may be the answer and hi is exclusive, so hi = mid keeps it as the boundary.",
          "probes": ["d1b-15#3"] } ] },
    { "id": "maths.logarithm", "title": "Logarithms", "summary": "…",
      "status": "assumed", "prerequisites": [], "taught": [], "misconceptions": [] },
    { "id": "dsa.recursion", "…": "…",
      "taught": [ { "lesson": "d1c", "level": "implementation", "planned": true } ] }
  ] }
```

| field | meaning |
|---|---|
| `id` | `<course>.<slug>`, where the prefix is the manifest `topics[].id`. It names the course that **owns** the concept, not where it is taught: a DSA lesson may teach `maths.logarithm` as a refresher. **Permanent**, like lesson ids, because mastery and recall hang off it. |
| `title`, `summary` | A name and one line the tutor can say aloud. |
| `prerequisites` | An explicit list of concept ids, from any course. No "(all above)". |
| `status: "assumed"` | Prior knowledge the course does not teach (`maths.logarithm`, `maths.geometric-series`). `taught` is empty, and the prefix doesn't have to be a manifest course yet. When a maths course arrives, the status is dropped and `taught` is filled; the id stays. |
| `taught[]` | One entry per (concept, lesson). `level` is what **that lesson's checks** ask of the learner: `intuition`, `maths` or `implementation`. `blocks` are the block ids that teach it. `checks` are exercise ids or recall card keys (`<block>#i`, the same keys `progress.json` uses) that test it. |
| `planned: true` | The lesson, or this concept's part of it, is not written yet. A planned entry has no blocks. |
| `misconceptions[]` | `{id, belief, fix, probes}`. `belief` is the wrong idea in the learner's words, `fix` is the correction, and `probes` are the exercises or cards a learner with this belief gets wrong. The global ref is `<concept>/<id>`. |

### The PM's five points

1. **`planned: true`: yes.** Typos stay errors. One refinement: a planned entry on a lesson that *is* in the manifest is a **warning**, not an error, because d2b exists but sliding window is still to be written into it (#10 brief).
2. **Explicit prerequisite lists: yes.** `dsa.pattern-recognition` (d7a) will list the concepts it mixes, not "all".
3. **Level per (concept, lesson): yes.** In the filled file, `dsa.amortized-cost` is `implementation` in d1a (DynArray, exercise d1a-17) and `maths` in d2a (planned). I defined level by what the checks ask, not by what the prose mentions, so the value can be checked by reading the exercises.
4. **The map holds the lesson list, not frontmatter: yes.** One place to edit, and blocks/checks need a block-level view that frontmatter would duplicate. The cost is that the author edits two files per lesson. The validator makes an unmapped lesson an error, so the map can't be skipped.
5. **Concept ids permanent: yes.** Renames break progress-based mastery silently (validate only sees broken references). If a concept must be split, keep the old id on the part that keeps most of the checks.

## 2. The filled file for M1–M2

There are 23 concepts: 21 `dsa.*` and 2 assumed `maths.*`. Eleven (concept, lesson) entries are written, all in d1a, d1b and d2b. The other 12 entries are planned (d1c, d1d, d2a–d2f, and sliding window in d2b). There are 27 misconceptions; 16 have probes.

| lesson | concepts (level) |
|---|---|
| d1a | op-counting (maths), big-o-classes (intuition), js-builtin-costs (impl), amortized-cost (impl), space-complexity (intuition) |
| d1b | loop-invariant (maths), binary-search (impl), lower-bound (impl), search-on-answer (impl) |
| d2b | two-pointers-converging (impl), read-write-pointer (impl); sliding-window planned |
| planned | recursion d1c, oracle-testing d1d, hashing + map-set-keys-js + amortized-cost (maths) d2a, prefix-sums d2c, linked-list d2d, stack-queue + monotonic-stack + js-builtin-costs d2e, lru-cache d2f |

Changes from my #6 draft, and why:
- **Split** `dsa.two-pointers` into converging and read/write. d2b's goals and exercises test them separately (d2b-04/05/12 against d2b-09/10/11). One concept would hide which shape the learner has missed.
- **Added** `dsa.lower-bound` (d1b's "the one to memorise", its own exercise d1b-10) and `dsa.space-complexity` (d1a-18).
- **Raised** `dsa.search-on-answer` from intuition to implementation, because d1b-12 (isqrt) makes the learner write it.
- **Changed** amortized cost in d1a from intuition to implementation, because d1a-17 is an implementation exercise.
- The d2b lesson is on its build branch (#10). Its block ids `d2b-NN` match the lab copy, with `d1c-` renamed.

**Rule for authors: what is one concept.** It has a one-line summary and at least one check of its own. If two goals of a lesson are tested by different exercises, they are two concepts.

## 3. What validate.mjs checks (agreed with the test-engineer on the thread)

The implementation is the test-engineer's PoC (`scripts/lib/concepts.mjs`, a pure `checkConcepts(map, lessons, factsById)`, validate.mjs section 1b, vitest fixtures plus one test on the real file, about 2 ms), extended with my additions A–D:

**Errors.**
- The shape is valid, and `version` is 1.
- Ids match `<course>.<slug>` and are unique. The prefix is a manifest course, unless the concept is `assumed`.
- Every prerequisite exists, no concept lists itself, and there are no cycles (reported with the path).
- `level` is one of the three. A lesson appears at most once per concept.
- A non-planned lesson is in the manifest.
- Every written manifest lesson is taught by at least one concept. This is what forces add-lesson to update the map.
- Every concept has a `taught` entry, or is `assumed`, in which case `taught` is empty.
- **(D)** `blocks` exist in that lesson. `checks` and `probes` are exercise ids or recall card keys. This uses build.mjs `lessonFacts`, plus one new `blockTypes` field, so card keys come from the same code as progress keys.
- **(C)** Misconceptions have a unique `id` within their concept, and both `belief` and `fix`.
- **Order, within one course:** a prerequisite is first taught no later than the first lesson that needs it. A prerequisite from another course must be assumed or taught in some written lesson.

**Warnings.**
- The prerequisite is only planned.
- A planned entry is on an existing lesson.
- A concept is taught but has no checks.
- An exercise or card is claimed by no concept.
- A lesson teaches a concept from another course.

The checks already paid off once: the "unclaimed card" warning found `d2b-14#7` (default `sort()` is lexicographic). I linked it as a probe of `dsa.binary-search/default-sort-numeric`. Eight seeded faults (cycle, unknown prerequisite, missing block, a concept block used as a check, out-of-order, missing `planned`, unknown prefix, duplicate) each give exactly one error.

**Not checked (judgement, for content-reviewer):** whether the blocks really teach the concept, whether the level is honest, and whether a misconception is real. Add to the reviewer's checklist: "the lesson's concept entries match its goals, and each written misconception has a probe, or say why not".

## 4. How the tutor and #11 use it

The demo is `use-map.mjs`, run on a fake progress export. **Mastery of a concept** = the share of its `checks` passed (`blocks[id].passed`, or `cards[key].lastGrade === "good"`). Assumed concepts count as 1. This is the link that makes everything below work without new tracking.

**The tutor** (`.claude/agents/tutor.md` needs two lines: read `assets/concepts.json`, use it as below):
- **A failed exercise becomes a diagnosis.** The learner fails `d1b-09`. The checks point to `dsa.binary-search`, and the probes to misconception `lo-equals-mid`, so the tutor names the belief and gives the fix. Then it walks `prerequisites`: `dsa.loop-invariant` is at mastery 0, so it re-teaches the invariant (blocks `d1b-01`, `d1b-04`, `d1b-07`) before the fix. Without the map, the tutor guesses this from prose.
- **Quiz by concept, not by lesson.** It asks the `checks` of weak concepts, across lessons.
- **Next step** = the frontier: concepts not mastered whose prerequisites all are, and which are taught in a written lesson. On the demo progress that gives `dsa.op-counting, dsa.loop-invariant`.

**The learning path (#11).** Pick a goal concept and take its prerequisite closure. Drop the mastered and assumed concepts, put the rest in topological order, and give for each one the lesson blocks and checks. The demo path to `dsa.read-write-pointer`, for a learner who already knows Big-O, is 2 concepts and 6 blocks (`d1b-01/04/07`, then `d2b-06/07/08`), not "d1a, d1b, d2b in full". The path follows block ids, so it can skip within lessons. The level filter supports an intuition-only route (for example, skip the `maths` entries of amortized cost). Planned entries show where the path runs into unwritten material.

Decisions #11 has to make, not this card: the mastery threshold (the demo uses 0.8), whether recall grades decay mastery, and whether a path may cross courses. The format already allows it.

Nice to have: the curriculum-indexer lists each lesson's concept ids in INDEX.md, so the tutor's first read already has them.

## 5. What it costs

- **Build (one card, test-engineer or site-builder):** port the PoC, add A–D, add `blockTypes` to `lessonFacts`, and copy `concepts.json` in once d2b is merged. That is about 150 lines plus about 15 tests, using the existing tools.
- **Per lesson, from then on:** content-author adds its concept entries (2–5 objects, a few hundred output tokens). The add-lesson and content-format skills need one paragraph each. The validator enforces it.
- **Tutor:** a two-line edit to tutor.md.

**Who keeps `blocks` and `checks` in sync.** The content-author does it, in the same edit that adds or changes blocks, as one step of add-lesson ("update the lesson's concept entries"). It costs little because block numbers don't get renumbered. The format already treats them as stable: d1a's later exercises were added as #17–#19 *after* #16, not slotted in, and recall cards are append-only. So most edits *add* ids rather than move them. The validator covers the rest:
- a removed or renamed block is an error;
- a new exercise or card that no concept claims is a warning;
- a written lesson with no concept is an error.

Nobody has to remember. The gate tells the author on the next `npm run check`.

**Is `blocks[]` worth it on day one?** `checks[]` is: mastery, diagnosis and #11 all depend on it. `blocks[]` only buys two things: the tutor can point at the exact teaching block, and the path can skip within a lesson. The M1–M2 file already has both, so it costs nothing now. **My recommendation is the PoC as it stands:** empty `blocks` is an error, and empty `checks` is a warning (as in §3). A concept can be taught before an exercise for it exists. A smaller first step would make `blocks` optional (validated when present) and `checks` required. In the PoC that swap is 2 lines and 2 test expectations, and the final file passes either way, so it is the PM's call.
- **For Pouyan:** nothing new to learn. It is plain JSON next to the manifest.

## 6. Open risks

- **Block-id drift.** If an author reorders cards in a recall block, `<block>#i` keys shift. That already breaks progress, and the format says only append. The validator can't catch a shift that lands on another existing card. Low risk, the same as progress today.
- **Level vocabulary for other subjects.** `maths` reads oddly for philosophy (#8). There "formal argument" plays that role. Rename or extend it on the card that adds the course; the levels live in code, so it is a one-line change.
- **Granularity is a judgement.** 21 DSA concepts for 10 lessons is about 2 per lesson. At that rate the 30-lesson course has about 70–80 concepts. If authors over-split, mastery gets noisy. The "one concept, one check of its own" rule is the brake.
- **Two files per lesson.** The map can go stale in content even when it is structurally valid. The reviewer checklist line in §3 is the mitigation; I haven't tested it.
- **I am unsure about** the mastery formula: unweighted, an mcq counts as much as an implementation exercise. That is fine for a first version of #11; weigh by exercise kind only if paths feel wrong.
