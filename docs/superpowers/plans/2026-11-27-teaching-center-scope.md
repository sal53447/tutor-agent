summary: Plan for card #14: two docs-only tasks that reword CLAUDE.md and the agent/skill files from "coding/CS only" to a personal teaching center with DSA in JavaScript as the only active course.

# Teaching Center Scope Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** CLAUDE.md and the agent/skill docs describe tutor-agent as a personal teaching center whose only active course is DSA in JavaScript, with no "coding/CS only" wording left.

**Architecture:** Docs only. Task 1 changes the repo-wide scope and the site-side rule (CLAUDE.md, site-contract, site-builder). Task 2 reframes the learner-side docs (tutor, content-author, study) as being about the DSA course. The "tests" are grep checks run before (must find the old wording) and after (must find the new wording, old wording gone).

**Tech Stack:** Markdown only.

**Spec:** `docs/superpowers/specs/2026-11-27-teaching-center-scope-design.md`

## Global Constraints

- Docs only: no changes under `assets/`, `scripts/`, `src/`, `content/`, no manifest edits.
- Prose says "course"; it is stated once (CLAUDE.md) and in `references/manifest.md` that a course is a `topics[]` entry in `assets/manifest.js`. Field names, lesson ids (`<topicLetter>…`), progress keys unchanged.
- The coding/CS limit is lifted: any subject may become a course, but only once it has its own card.
- Vocabulary (block types, stepper kinds, execution modes) is built only for a course on the board, never speculatively.
- Keep DSA teaching guidance (Python bridges, JS, invariants) intact; only frame it as the DSA course.
- Existing voice: short, plain sentences. Don't touch the portal-shell-home-course-module worktree.

## Review Focus

1. A reader skimming CLAUDE.md might take "any subject" as license to start a second course now. Expected: the same paragraph says DSA is the only active course and new ones start on their own card. Pinned by Task 1 Step 4 grep for "only active course" and "its own card".
2. Leftover coding-only wording in a file the spec didn't list. Expected: none anywhere in `CLAUDE.md` or `.claude/`. Pinned by Task 2 Step 4 repo-wide grep.
3. "Course" used without saying what it is in the manifest, so a site-builder looks for `courses[]`. Expected: both CLAUDE.md and `references/manifest.md` name `topics[]`. Pinned by Task 1 Step 4.
4. Agent frontmatter broken by an edit to a `description:` line (YAML). Expected: each edited file still starts with a valid `---` block whose `name:` is unchanged. Pinned by Task 2 Step 4 `head -3` check.
5. DSA-specific guidance accidentally deleted while reframing. Expected: "Python bridge" lines still present in content-author and tutor. Pinned by Task 2 Step 4.

---

### Task 1: Repo scope and the site-side vocabulary rule

**Files:**
- Modify: `CLAUDE.md:7`
- Modify: `.claude/skills/site-contract/references/manifest.md:46`
- Modify: `.claude/skills/site-contract/SKILL.md:18`
- Modify: `.claude/agents/site-builder.md:3` (description), `:12-13` (Rules)

**Interfaces:**
- Produces: the term "course" = a `topics[]` entry, used by Task 2.

- [ ] **Step 1: Check the old wording is there**

Run: `grep -n "Scope is coding / CS only" CLAUDE.md; grep -n "still coding/CS" .claude/skills/site-contract/references/manifest.md; grep -n "add a new topic to the manifest" .claude/agents/site-builder.md`
Expected: one hit each.

- [ ] **Step 2: Edit `CLAUDE.md:7`**

Replace the paragraph with (keep this text; the sentence about lessons is the existing one):

> A **personal teaching center** for one learner, an experienced engineer with a Python background. Each subject is a **course**: a `topics[]` entry in `assets/manifest.js`. The only active course is **data structures & algorithms, taught in JavaScript**. A new subject comes as a new course in the manifest, started on its own card. Don't build vocabulary (block types, stepper kinds, execution modes) for a subject that isn't on the board yet. Lessons are interactive pages with animated step-throughs, runnable playgrounds, graded exercises and spaced-recall cards. Claude Code agents write them.

- [ ] **Step 3: Edit the three site-side files**

- `references/manifest.md:46`: heading becomes `**Add a course** (a \`topics[]\` entry; any subject, e.g. linear algebra or SQL, only once it has its own card)`. Steps 1-4 below it unchanged.
- `site-contract/SKILL.md:18`: append to the paragraph: "Vocabulary is added for a course that is on the board, never speculatively for a future subject."
- `site-builder.md`: in the description, `"add a new topic to the manifest"` → `"add a new course to the manifest"`; under Rules, add a bullet after the first one: `- **Only for courses on the board.** Build vocabulary for a course that has a card, never ahead of a subject that doesn't.`

- [ ] **Step 4: Verify**

Run:
```bash
grep -c "only active course" CLAUDE.md            # 1
grep -c "its own card" CLAUDE.md                   # 1
grep -c "topics\[\]" CLAUDE.md                     # ≥1
grep -n "Add a course" .claude/skills/site-contract/references/manifest.md   # 1 hit, contains topics[]
grep -n "never speculatively" .claude/skills/site-contract/SKILL.md         # 1 hit
grep -n "Only for courses on the board\|new course to the manifest" .claude/agents/site-builder.md  # 2 hits
grep -rniE "coding ?/ ?CS|CS only|generic learning framework" CLAUDE.md .claude/skills/site-contract .claude/agents/site-builder.md  # no output
```

- [ ] **Step 5: Commit**

```bash
git add CLAUDE.md .claude/skills/site-contract .claude/agents/site-builder.md
git commit -m "card #14: scope is a teaching center, DSA the only active course"
```

### Task 2: Frame learner-side docs as the DSA course

**Files:**
- Modify: `.claude/agents/tutor.md:3` (description), `:9` (opening line)
- Modify: `.claude/agents/content-author.md:33`
- Modify: `.claude/skills/study/SKILL.md:3`
- Read only: `.claude/skills/content-format/SKILL.md` (spec: no change)

**Interfaces:**
- Consumes: "course" = `topics[]` entry (Task 1).

- [ ] **Step 1: Check the old wording is there**

Run: `grep -n "tutor for this curriculum (data structures" .claude/agents/tutor.md; grep -n "^- The learner is an experienced Python engineer" .claude/agents/content-author.md; grep -n "Learner entry point for this curriculum" .claude/skills/study/SKILL.md`
Expected: one hit each.

- [ ] **Step 2: Edit tutor and content-author**

- `tutor.md:3`: "The learner-facing tutor for this curriculum (data structures & algorithms, in JavaScript, for a Python engineer)." → "The learner-facing tutor for the teaching center; the active course is data structures & algorithms, in JavaScript, for a Python engineer." Rest of the description unchanged.
- `tutor.md:9`: "You are the tutor for a curriculum that teaches data structures & algorithms, …" → "You are the tutor for a personal teaching center. Its only active course teaches data structures & algorithms, in JavaScript, to an experienced engineer whose background is Python." Rest of the paragraph unchanged.
- `content-author.md:33`: prefix "In the DSA course, " → "- In the DSA course, the learner is an experienced Python engineer, and lessons use JavaScript. …" Rest unchanged.

- [ ] **Step 3: Edit study**

- `study/SKILL.md:3`: "Learner entry point for this curriculum." → "Learner entry point for the teaching center (active course: DSA)." Rest unchanged.

- [ ] **Step 4: Verify**

Run:
```bash
grep -c "active course" .claude/agents/tutor.md                     # 2
grep -c "In the DSA course" .claude/agents/content-author.md         # 1
grep -c "active course: DSA" .claude/skills/study/SKILL.md           # 1
grep -c "Python bridge" .claude/agents/tutor.md .claude/agents/content-author.md   # each ≥1
for f in .claude/agents/tutor.md .claude/agents/content-author.md .claude/skills/study/SKILL.md; do head -2 "$f"; done   # '---' then 'name: <unchanged>'
grep -rniE "coding ?/ ?CS|CS only|generic learning framework" CLAUDE.md .claude   # no output
git diff --stat main -- assets scripts src content   # no output
```

- [ ] **Step 5: Commit**

```bash
git add .claude/agents/tutor.md .claude/agents/content-author.md .claude/skills/study/SKILL.md
git commit -m "card #14: tutor, content-author, study framed as the DSA course"
```
