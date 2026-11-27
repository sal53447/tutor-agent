summary: The concept map is one plain JSON file, `assets/concepts.json`. It holds concepts with permanent `<course>.<slug>` ids, explicit prerequisites, misconceptions, and for each lesson that teaches a concept, the level plus the exact blocks and exercises involved. DSA M1–M2 is filled in (23 concepts). validate.mjs gets 11 error checks and 5 warnings, proven in a PoC: 0 errors on the real file, about 14 ms added. It is ready to build once d2b (#10) is merged.

# Concept map: format for concepts and prerequisites (#5)

Advisors: [educator](educator.md) (format, filled file, tutor/#11 use) · [test-engineer](test-engineer.md) (checks, PoC, timings). They agreed on everything on the card thread. Neither file contradicts the other.

## The answer

**One file, `assets/concepts.json`, next to the manifest.** Each concept has these parts ([format](educator.md#1-the-format)):

- **Id.** `id` is `<course>.<slug>` (`dsa.lower-bound`). The prefix names the course that owns the concept, so no separate `course` field can drift from it. Ids are **permanent**, like lesson ids, because mastery is computed from them.
- **Name.** `title` and `summary` give the concept a name and one line the tutor can say.
- **Prerequisites.** `prerequisites` is an explicit list of ids, from any course. "(all above)" is not allowed.
- **Assumed knowledge.** `status: "assumed"` marks prior knowledge no course teaches yet (`maths.logarithm`). That is how DSA can point at maths across topics before a maths course exists, and the id stays when that course arrives.
- **Taught.** `taught[]` has one entry per (concept, lesson) pair:
  - **Level:** `intuition`, `maths` or `implementation`. It is defined by what *that lesson's exercises* ask of the learner, so the value can be checked by reading them.
  - **Blocks:** the block ids that teach the concept.
  - **Checks:** the exercise ids or recall card keys that test it. These are the same keys `progress.json` uses.
  - **Planned:** `planned: true` for a lesson that isn't written yet. This is what lets typos stay errors while the plan stays in the file.
- **Misconceptions.** `misconceptions[]` holds objects with `id`, `belief` (the wrong idea), `fix`, and `probes` (the exercises a learner holding that belief gets wrong).

**Filled example:** DSA M1–M2 has 23 concepts (21 `dsa.*` and 2 assumed `maths.*`) and 27 misconceptions. Eleven (concept, lesson) entries are written, for d1a, d1b and d2b, and 12 are planned ([table](educator.md#2-the-filled-file-for-m1m2)). The file is `docs/agents/educator/reports/5-artifacts/concepts.json`.

**What validate.mjs checks:** 11 errors and 5 warnings ([list](test-engineer.md#the-checks)). Two of them carry the most weight:
- **A written lesson that no concept points at is an error.** That is what forces every new lesson through add-lesson to update the map.
- **Order:** within a course, a prerequisite must be taught no later than the first lesson that needs it. This makes the course order testable, which the manifest alone can't do.

Block and card ids are read through build.mjs `lessonFacts`, not a second parser. The educator's regex prototype silently missed `:::exercise #01`, which the build accepts ([repro](test-engineer.md#what-i-measured)).

**Measured:** the educator's real file gives 0 errors and 1 expected warning (sliding window is still planned in d2b). Every seeded fault is caught with its own message. 19 vitest tests pass. `npm run validate` goes from 0.33–0.37 s to 0.35–0.40 s ([timings](test-engineer.md#what-i-measured)).

**What it is for:** mastery of a concept is the share of its `checks` passed in `progress.json`, with no new tracking. With that:
- the tutor can turn a failed exercise into a named misconception plus the prerequisite to re-teach;
- the tutor can quiz by concept across lessons;
- #11 can build a path down to block level. The demo path to `dsa.read-write-pointer` is 2 concepts and 6 blocks, not three whole lessons ([demo](educator.md#4-how-the-tutor-and-11-use-it)).

## Trade-offs

- **Two files per lesson.** The author edits the lesson and its concept entries, which is 2–5 small objects. The cost is a few hundred tokens per lesson. The gate enforces it, so nobody has to remember ([cost](educator.md#5-what-it-costs)).
- **`blocks[]` is the optional part.** `checks[]` is required: mastery, diagnosis and #11 all depend on it. `blocks[]` only buys "point at the exact teaching block" and "skip within a lesson". The educator recommends keeping both, since M1–M2 already has them. **My call: keep both.** Block numbers are append-only, so upkeep is low, and the gate catches a removed id. In the checks this means two things:
  - A written `taught` entry needs at least one block. This is an error, as in the PoC today.
  - A taught concept with no check in any written lesson is **an error**, not a warning. Checks may sit in a later lesson than the one that first teaches the concept.

  The educator ([§5](educator.md#5-what-it-costs)) would keep it a warning, as in the PoC. I'm overruling that: a concept with no check can never count as mastered, so the tutor and #11 silently skip it. Pouyan can reverse this at build time.

  The PoC currently has that second rule as a warning. Changing it is 2 lines plus 2 test expectations, and the final file passes either way ([note](test-engineer.md)).
- **validate imports build.mjs** (about 50 ms, renderer libraries loaded). It is acceptable now. If it ever matters, `parseSource` and `lessonFacts` move to `scripts/lib/source.mjs`.
- **For Pouyan:** nothing new to learn. It is plain JSON and plain JS, with no new dependency.

## Build scope (for the builder)

1. Copy from `docs/agents/test-engineer/reports/5-artifacts/`. These are the lab files, kept there so they survive `lab rm`. [Report](../../agents/test-engineer/reports/5-concept-map-checks.md).
   - `scripts/lib/concepts.mjs` (a pure `checkConcepts`, about 170 lines);
   - validate.mjs section 1b;
   - `tests/concepts.test.mjs` (19 tests).
2. `scripts/build.mjs`: `lessonFacts` also returns `blockTypes`. Then update `tests/portal.test.mjs`, which compares that output with `toEqual`.
3. `assets/concepts.json`: copy from `docs/agents/educator/reports/5-artifacts/concepts.json`.
4. Text edits, one paragraph or line each:
   - `content-format` and `add-lesson` skills: "update the lesson's concept entries";
   - `tutor.md`: read `assets/concepts.json`;
   - content-reviewer checklist: "concept entries match the lesson's goals; each written misconception has a probe, or say why not".
5. **Depends on #10:** the file maps d2b, which is still on its build branch. Build after d2b is merged, or drop d2b's entries and re-add them with that merge.

## Still open

- **Renames:** validate can't see a concept-id rename, only the broken references it leaves. A git-diff check would need its own card, if wanted.
- **The "exercise/card claimed by no concept" warning** will be loud until M1 is fully mapped. The test-engineer suggests making it an error after that.
- **The `maths` level name** reads oddly for philosophy (#8). Rename it on the card that adds that course; it is a one-line change in code.
- **Mastery formula, threshold, decay, cross-course paths** belong to #11, not here. The format already allows each of them.
- **Untested:** whether the reviewer checklist line keeps the map's *content* honest. Structure is gated; meaning isn't.
