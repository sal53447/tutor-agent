summary: Bring the lab's two-pointers lesson into the repo as d2b ("Two pointers on arrays"), the first lesson of a new module M2 "Hashing and linear structures", with its manifest entry and INDEX line, done when npm run check is clean for d2b.

# Lesson d2b: two pointers, brought in from the lab (card #10)

Short design (small change). Input: [brief](../../briefs/2026-11-27-measure-the-cost-of-one-lesson-today/brief.md), section "Build scope".

## Intent

Card #10 measured the cost of one add-lesson run, and that run produced a good lesson (checks clean,
reviewer verdict "ship"). Keep it rather than paying ~0.5M tokens for it again. The #6 course plan reserves
d1c for "Recursion and the call stack", so the lesson comes in as **d2b**, the M2 slot for two pointers.
Lesson ids are permanent once in the manifest.

## Goals

- `src/dsa/hashing-linear/d2b-two-pointers.md`: the lab lesson with `id: d2b` (block ids become `d2b-01` … `d2b-14`).
- Manifest: new module after Foundations, with d2b as its only lesson.
- INDEX.md: the lab's line for the lesson, under the new module, with the id changed. The course header count goes from 2 to 3 lessons.
- `npm run check` is clean for d2b on dev (`CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`).

## Non-goals

- Sliding window, d2a, and any other M2 lesson. They come later with the M2 lessons.
- Cost cuts 1–3 from the brief. Each is its own card.
- `smoke.mjs` and `package-lock.json` from the lab.
- Any content change to the lesson beyond the id.

## Anti-goals

- Reusing or claiming `d1c` anywhere.
- Editing the lesson's prose or exercises, which would void the reviewer's "ship" verdict.

## Decisions

| What | Value | Whose |
|---|---|---|
| Lesson id | `d2b` | Pouyan (build scope) |
| Lesson title | "Two pointers on arrays" (the lab title). Rename to the plan's "Two pointers and sliding window" when sliding window is added. | Pouyan |
| Module | title "Hashing and linear structures", placed after Foundations | Pouyan (build scope) |
| Module slug / folder | `hashing-linear` → `src/dsa/hashing-linear/` | my call, agreed |
| Module intro | "Structures that trade memory for speed, and linear scans that do in one pass what a nested loop does in n²." | my call, agreed |
| Lesson `minutes` | 30 (d1a 35, d1b 25; 14 blocks, 6 exercises) | my call, agreed |
| New course outcome | "Replace an O(n²) pair loop with two pointers, and argue from the invariant why it misses no answer." | my call, agreed |

Manifest entry, in today's format:

```js
{ slug: "hashing-linear", title: "Hashing and linear structures",
  intro: "Structures that trade memory for speed, and linear scans that do in one pass what a nested loop does in n².", lessons: [
  { id: "d2b", file: "d2b-two-pointers.html", title: "Two pointers on arrays", minutes: 30 },
]},
```

## Approaches

1. **Copy the file, change the id, write the manifest entry by hand** — chosen. It touches 1 line of
   the lesson plus the manifest and INDEX entries. The review verdict still holds.
2. Apply the lab's `manifest-index.diff`. Rejected: the manifest has changed since (course metadata,
   `minutes`; the diff uses the old `desc`/`time` fields), and the brief says not to.
3. Run add-lesson again to produce d2b fresh. Rejected: ~0.5M tokens for a lesson we already have.

## Constraints

- Source: `/home/admin/projects/tutor-agent/docs/agents/test-engineer/reports/10-artifacts/d1c-two-pointers.md`
  (only in the main checkout, uncommitted; read it from there). Its only `d1c` is the frontmatter `id`.
- Don't touch the files or ports of the other running builds (`math-blocks-formulas-katex-and-i`,
  `snippets-per-lesson-id-run-in-a`).
- `content/` is generated and gitignored. Only the source, manifest and INDEX are committed.

## Left to the builder

- If `npm run check` fails because the format or runtime changed since the lab run, fix the smallest
  thing in the lesson that restores the check, and record it in the commit message. If the fix needs
  more than mechanical edits, stop and report it instead of rewriting.
- The prerequisites `d2a` (in the plan) and `d1b` (cited in the text) need no manifest field. Nothing to do.
