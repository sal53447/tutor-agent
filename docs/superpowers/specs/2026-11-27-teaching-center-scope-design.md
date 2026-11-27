summary: Card #14: reword CLAUDE.md and the agent/skill docs from "coding/CS only" to a personal teaching center where DSA in JavaScript is the only active course; docs only.

# Teaching center scope, DSA first (card #14)

Size: a small change (docs only, ~6 files, a few lines each). No code, schema or manifest changes.

## Intent

From card #1 (Pouyan, 2026-11-27): tutor-agent is no longer framed as a coding course. It is a personal teaching center. Today it has one active subject, DSA taught in JavaScript. More subjects may come, but each arrives deliberately: as its own course in the manifest, started on its own card. The docs should say this, and the agents should stop reading "this curriculum = DSA" as the definition of the whole repo.

## Decisions (Pouyan)

1. **"Course" in prose, `topics[]` in code.** Docs say "course" (matches the card and the portal screens) and state once that a course is a `topics[]` entry in `assets/manifest.js`. Schema, ids (`<topicLetter>…`) and field names stay as they are. If the portal build renames `topics`, that is one line to update.
2. **The coding/CS limit is lifted.** Any subject Pouyan wants to learn can become a course (the boards already sketch linear algebra). The guard against sprawl is the card rule and the vocabulary rule, not a subject list.
3. **Approach 1: reword scope and frame DSA as the active course.** Agents keep their DSA-specific teaching guidance, labelled as being about the DSA course.

## Goals / non-goals / anti-goals

- Goal: CLAUDE.md states the four points: personal teaching center; DSA in JavaScript is the only active course; new subjects come as new courses in the manifest, each started on its own card; no vocabulary for subjects not on the board yet.
- Goal: no doc still says "coding/CS only" or implies it.
- Non-goal: per-course learner profiles, a course-aware tutor, a `courses[]` rename, any change to `assets/`, `scripts/`, `src/`.
- Anti-goal: wording that invites building widgets, block types or execution modes for a hypothetical subject.

## Approaches considered

1. **Reword scope + frame DSA as the active course** (picked): consistent docs, nothing built ahead of a card, docs only.
2. Also make agents course-generic now (per-course learner profile read from the manifest): builds for subjects not on the board, contradicting the new rule; also more than docs.
3. Only CLAUDE.md and manifest.md: smallest, but tutor/content-author/study would keep describing the whole center as DSA.

## Changes, file by file

| file | change |
|---|---|
| `CLAUDE.md`, "What this repo is" | Replace "Current topic: … Scope is coding / CS only; don't generalise it into a generic learning framework." with the four points. Proposed text: *"A **personal teaching center** for one learner (an experienced engineer with a Python background). Each subject is a **course**: a `topics[]` entry in `assets/manifest.js`. The only active course is **data structures & algorithms, taught in JavaScript**. A new subject comes as a new course in the manifest, started on its own card. Don't build vocabulary (block types, stepper kinds, execution modes) for a subject that isn't on the board yet."* Keep the lesson-format sentence that follows. |
| `.claude/skills/site-contract/references/manifest.md:46` | "**Add a topic** (e.g. SQL, Docker, system design — still coding/CS)" → "**Add a course** (a `topics[]` entry; any subject, e.g. linear algebra or SQL, only once it has its own card)". Steps unchanged. |
| `.claude/skills/site-contract/SKILL.md` (by the vocabulary rule, ~line 18) | One sentence: vocabulary is added for a course on the board, never speculatively for a future subject. |
| `.claude/agents/site-builder.md`, Rules | Same one-line rule; description example "add a new topic to the manifest" → "add a new course to the manifest". |
| `.claude/agents/tutor.md` | Description and opening line: "the tutor for this curriculum (data structures & algorithms …)" → "the tutor for the teaching center; the active course is data structures & algorithms, in JavaScript, for a Python engineer". Teaching guidance unchanged. |
| `.claude/agents/content-author.md` | Content rules first line: "The learner is an experienced Python engineer, and lessons use JavaScript." → prefixed "In the DSA course, …". Rest unchanged. |
| `.claude/skills/study/SKILL.md` | Description: "this curriculum" → "the teaching center (active course: DSA)". Modes unchanged. |
| `.claude/skills/content-format/SKILL.md` | Checked: no scope wording. Python-bridge rules are DSA-course guidance that stays. No change. |

## Constraints

- Docs only. Don't touch files the portal-shell-home-course-module build is likely changing (portal pages, `assets/runtime/`, manifest code).
- No schema or migration changes: manifest fields, lesson ids and progress keys stay as they are.

## Left to the builder

- Exact phrasing inside each line, as long as it keeps the decisions above and stays in the existing voice (short, plain).
- Final check: `grep -rniE "coding ?/ ?CS|coding/CS|CS only" CLAUDE.md .claude` returns nothing.
