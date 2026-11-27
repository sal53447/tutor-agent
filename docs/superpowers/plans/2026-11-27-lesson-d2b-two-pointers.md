summary: Two tasks bring the lab's two-pointers lesson in as d2b: add the source and the manifest entry, proved by npm run check, then add the INDEX.md line.

# Lesson d2b (two pointers) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put the reviewed lab lesson in the repo as `d2b`, "Two pointers on arrays", the only lesson of a new module "Hashing and linear structures".

**Architecture:** No code changes. A lesson source plus a manifest entry; `scripts/build.mjs` renders it, and the existing gates (validate, snippets, smoke) are the tests.

**Tech Stack:** Markdown lesson source, `assets/manifest.js`, Node gate scripts, Playwright Chromium for smoke.

**Spec:** `docs/superpowers/specs/2026-11-27-lesson-d2b-two-pointers-design.md`

## Global Constraints

- Lesson id `d2b`; never write `d1c` anywhere in the repo.
- Lesson content stays exactly as in the lab copy except the frontmatter `id` line.
- Work only inside this worktree (`/home/admin/projects/tutor-agent/.worktrees/lesson-d2b-two-pointers`); don't touch the `math-blocks-formulas-katex-and-i` or `snippets-per-lesson-id-run-in-a` worktrees.
- Don't copy `smoke.mjs` or `package-lock.json` from the lab. `content/` is generated: never commit it.
- On dev, smoke needs `CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. A stray `d1c` left in the source would give block ids `d1c-NN`, which collide with the future recursion lesson. Task 1 Step 2 greps for it.
2. Navigation: d2b is now the lesson after d1b (prev/next crosses the module boundary). Smoke clicks the nav on every lesson, so Task 1 Step 5 covers it.
3. The portal course page lists 2 modules, and the course total goes from 60 to 90 min (shown as `about 1.5 h`). Smoke loads the portal pages; Task 1 Step 6 checks the numbers in the built course page.
4. Existing lessons d1a and d1b must still pass. `npm run check` runs every lesson, not only d2b.
5. If a gate fails because of format drift since the lab run, apply the spec's rule: fix only mechanically, record it in the commit message, otherwise stop and report.

---

### Task 1: Lesson source and manifest entry

**Files:**
- Create: `src/dsa/hashing-linear/d2b-two-pointers.md` (copied from `/home/admin/projects/tutor-agent/docs/agents/test-engineer/reports/10-artifacts/d1c-two-pointers.md`)
- Modify: `assets/manifest.js` (the `outcomes` array, and `sections` after the `foundations` entry)

**Interfaces:**
- Produces: manifest lesson `{ id: "d2b", file: "d2b-two-pointers.html", title: "Two pointers on arrays", minutes: 30 }` in section `hashing-linear`. Task 2 uses the id, title and folder.

- [ ] **Step 1: Copy the source**

```bash
mkdir -p src/dsa/hashing-linear
cp /home/admin/projects/tutor-agent/docs/agents/test-engineer/reports/10-artifacts/d1c-two-pointers.md src/dsa/hashing-linear/d2b-two-pointers.md
```

- [ ] **Step 2: Change the id, then prove it's the only change**

Change frontmatter line 2 from `id: d1c` to `id: d2b`.

Run: `grep -c d1c src/dsa/hashing-linear/d2b-two-pointers.md; diff /home/admin/projects/tutor-agent/docs/agents/test-engineer/reports/10-artifacts/d1c-two-pointers.md src/dsa/hashing-linear/d2b-two-pointers.md`
Expected: `0`, then a diff showing only line 2 (`< id: d1c` / `> id: d2b`).

- [ ] **Step 3: Run validate to see it fail before the manifest entry exists**

Run: `npm run validate`
Expected: FAIL. `build.mjs` prints `src/dsa/hashing-linear/d2b-two-pointers.md: not in assets/manifest.js — add it or delete it`.

- [ ] **Step 4: Add the module and the outcome to `assets/manifest.js`**

Append to the dsa `outcomes` array:
`"Replace an O(n²) pair loop with two pointers, and argue from the invariant why it misses no answer",`

Add as the second `sections` entry, after `foundations`, matching the existing alignment style:

```js
{ slug: "hashing-linear", title: "Hashing and linear structures",
  intro: "Structures that trade memory for speed, and linear scans that do in one pass what a nested loop does in n².", lessons: [
  { id: "d2b", file: "d2b-two-pointers.html", title: "Two pointers on arrays", minutes: 30 },
]},
```

- [ ] **Step 5: Run every gate**

Run: `CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run check && npm test`
Expected: validate, snippets and smoke report no failures for d1a, d1b and d2b (d2b's exercises `d2b-04`, `-05`, `-09`, `-10`, `-11`, `-12` run in snippets), and vitest passes. Record the `npm run check` wall time for the card.

- [ ] **Step 6: Check the course page numbers**

Run: `grep -o "Hashing and linear structures\|3 lessons · about 1.5 h\|30 min" content/dsa/index.html | sort | uniq -c`
Expected: all three strings present: the module is listed, the course chip shows 35+25+30 = 90 min as `about 1.5 h` (`hours()` in `scripts/portal.mjs`), and the d2b row shows `30 min`.

- [ ] **Step 7: Commit**

```bash
git add src/dsa/hashing-linear/d2b-two-pointers.md assets/manifest.js
git commit -m "card #10: add d2b two pointers (lab lesson, id only changed) in new module M2

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: INDEX.md line

**Files:**
- Modify: `INDEX.md` (course header line, and a new module section after Foundations)

**Interfaces:**
- Consumes: id `d2b`, title "Two pointers on arrays", folder `hashing-linear/` from Task 1.

- [ ] **Step 1: Edit INDEX.md**

Change `## Data structures & algorithms (2 lessons) — \`src/dsa/\`` to `(3 lessons)`. After the Foundations list, add:

```markdown

### Hashing and linear structures — `hashing-linear/`

- **d2b — Two pointers on arrays** — <the lab line's text after "Two pointers on arrays — ", verbatim from `manifest-index.diff` in the artifacts folder>
```

- [ ] **Step 2: Verify**

Run: `grep -c d1c INDEX.md; grep -n "d2b\|3 lessons\|hashing-linear" INDEX.md`
Expected: `0`, then the header, the section heading and the d2b line.

- [ ] **Step 3: Commit**

```bash
git add INDEX.md
git commit -m "card #10: INDEX.md line for d2b

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```
