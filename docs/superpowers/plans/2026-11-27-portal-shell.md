summary: Implementation plan for card #12, in 10 tasks: smoke Chrome fallback, manifest course metadata, exercise-only status rules, progress stats, light/dark tokens, generated portal pages, portal runtime, validator and smoke coverage, docs.

# Portal Shell Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `build.mjs` generates a portal (home, course, module, progress, review shell) from a richer manifest, a small runtime fills in learner progress, and one light/dark token set replaces today's dark-first theme.

**Architecture:** The build writes complete static HTML for everything known from the manifest and the lesson sources, and marks every learner-specific element as a slot (`data-slot`). One module, `assets/runtime/portal.js`, reads localStorage progress once and fills the slots, using pure functions in `assets/runtime/stats.js`. Tokens live once in `assets/styles.css`; old variable names alias the new ones.

**Tech Stack:** Node ≥ 20 ES modules, `marked` + `yaml` (already used by the build), vitest, playwright-core with Chrome or Playwright's cached Chromium, `@fontsource/inter` + `@fontsource/jetbrains-mono` (new devDependencies, woff2 only, vendored).

**Spec:** `docs/superpowers/specs/2026-11-27-portal-shell-design.md` (read it with this plan; section numbers below, written §N, refer to it).

## Global Constraints

- Work in `/home/admin/projects/tutor-agent/.worktrees/portal-shell-home-course-module`. Before task 1, run `npm install` (no `node_modules` yet).
- Run smoke and check with `CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome` (no Google Chrome on this server).
- Lesson ids, block ids (`d1b-NN`), card keys (`<blockId>#<i>`), the localStorage key `curriculum-progress-v3` and the v3 store shape do not change. Existing exports still import.
- No invented content: no placeholder courses, lessons or numbers. Anything not computable from the manifest, the sources or progress is not shown (§Non-goals list).
- No template engine and no new runtime dependency; HTML is string-built in `build.mjs` with its `esc`/`escAttr`.
- Generated files are gitignored: `content/`, root `index.html`, root `progress.html`, root `review.html`.
- The nav shows: site name, Courses, Review (with due count), Progress, theme toggle. No Concept map, no "Ask the tutor".
- Text contrast ≥ 4.5:1 in both themes; touch targets ≥ 44px; real `<a href>` and `<button>`; no horizontal scroll at 390px width.
- Copy: "course" and "module" in the UI; manifest keys stay `topics` and `sections`.
- Commit after every task, with the trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **localStorage unavailable or corrupt** (private mode throws, or the JSON is garbage): every portal page still renders its static content, the slots show the empty-progress state, and there are no console errors. → Task 4 test `stats on empty progress`; Task 7 Step "storage throws".
2. **Progress for ids not in the manifest** (retired lessons, an old export with v1 ids like `1f-06`, cards of a deleted lesson): ignored everywhere, never counted, never crashes. → Task 4 test `ignores unknown ids`.
3. **Importing a bad file** (not JSON, or not version 3): an alert names the problem, and the stored progress is unchanged. → Task 9 smoke step "bad import".
4. **A lesson with zero exercises**: done only via the read tick, no "0 exercises" text, no divide-by-zero bars (NaN%). → Task 3 test `no-exercise lesson`; Task 4 test `zero totals`.
5. **Phone width (390px)**: no horizontal scroll on any portal page; the nav wraps and the cards stack. → Task 9 smoke step "phone width".

---

### Task 1: Smoke runs on this server

**Files:**
- Modify: `scripts/smoke.mjs` (the `chromium.launch` line)
- Modify: `CLAUDE.md` (Running block)

**Interfaces:**
- Produces: `CHROME=<path>` env var honoured by `npm run smoke` / `npm run check`.

- [ ] **Step 1:** Run `npm run smoke -- d1a` without `CHROME`. Expected: fails to launch (Chrome not found). This is the failing check.
- [ ] **Step 2:** Launch with `process.env.CHROME ? { executablePath: process.env.CHROME, headless: !headed } : { channel: "chrome", headless: !headed }`. Update the header comment.
- [ ] **Step 3:** Run `CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run check`. Expected: ends `smoke: all good`, exit 0.
- [ ] **Step 4:** In CLAUDE.md's Running block add: `CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run check   # no Google Chrome installed: use Playwright's Chromium`. Change the `smoke` line's comment from `real Chrome (/usr/bin/google-chrome)` to `real Chrome (or $CHROME)`.
- [ ] **Step 5:** Commit: `smoke: CHROME=<path> fallback for servers without Google Chrome`.

### Task 2: Manifest course metadata and helpers

**Files:**
- Modify: `assets/manifest.js`
- Modify: `scripts/validate.mjs` (section 1: drop the `desc` lesson-count rule, add metadata rules)
- Test: `tests/manifest.test.mjs`

**Interfaces:**
- Produces (in `assets/manifest.js`):
  - `CURRICULUM.title = "Tutor"`; topic fields `mark, pitch, level, outcomes[], prerequisites[], bridge, runs`; section field `intro`; lesson field `minutes`. `desc` and `time` are removed.
  - `LEVELS = ["beginner", "intermediate", "advanced"]`
  - `moduleUrl(topic, section) → "/content/<topic.slug>/<section.slug>/"`
  - `courseUrl(topic) → "/content/<topic.slug>/"`
  - `courses() → Course[]` where `Course = { ...topic, url, minutes, lessons: Lesson[], modules: Module[] }`, `Module = { slug, title, intro, number /*1-based*/, url, minutes, lessons: Lesson[], course: Course }`, `minutes` = sum of lesson minutes.
  - `courseOf(lessonId) → Course | null`
  - `allLessons()` items now also carry `minutes`; `findLesson` and `neighbours` are unchanged.

- [ ] **Step 1: Write the failing tests** in `tests/manifest.test.mjs`:

```js
it("describes each course", () => {
  for (const c of courses()) {
    expect(c.pitch).toBeTruthy();
    expect(LEVELS).toContain(c.level);
    expect(c.outcomes.length).toBeGreaterThan(0);
    expect(c.prerequisites.length).toBeGreaterThan(0);
    for (const m of c.modules) expect(m.intro).toBeTruthy();
    for (const l of c.lessons) expect(Number.isInteger(l.minutes) && l.minutes > 0).toBe(true);
  }
});
it("derives course and module urls and totals", () => {
  const dsa = courses().find(c => c.id === "dsa");
  expect(dsa.url).toBe("/content/dsa/");
  expect(dsa.modules[0]).toMatchObject({ number: 1, url: "/content/dsa/foundations/" });
  expect(dsa.minutes).toBe(60);
  expect(dsa.modules[0].course).toBe(dsa);
  expect(courseOf("d1b").id).toBe("dsa");
  expect(courseOf("zz9")).toBeNull();
  expect(CURRICULUM.title).toBe("Tutor");
});
```

- [ ] **Step 2:** Run `npx vitest run tests/manifest.test.mjs`. Expected: FAIL (`courses` is not exported).
- [ ] **Step 3: Fill in the manifest data.** DSA topic: `title: "Data structures & algorithms in JavaScript"`, `mark: "{ }"`, `level: "intermediate"`, `pitch`: "For an engineer coming from Python. Step through each algorithm, run and break the code, pass graded exercises, and keep it with recall cards." Outcomes are only what d1a and d1b deliver: "Read a loop nest and state its Big-O, including hidden costs in JS built-ins" and "Write binary search and lower bound from the invariant, without off-by-one bugs". `prerequisites`: "Fluent programming in Python", "Enough JavaScript to read a loop", "No math beyond logarithms". Keep `bridge` and `runs`. Foundations `intro`: "How to measure an algorithm, and the first one worth measuring." Minutes: d1a `35`, d1b `25`. Update the file's header comment: topic = course, section = module.
- [ ] **Step 4:** Implement `LEVELS`, `courseUrl`, `moduleUrl`, `courses`, `courseOf`, and `minutes` on `allLessons()` items.
- [ ] **Step 5: Validator manifest rules.** In `validate.mjs` §1, delete the `WORDS`/desc-count block. Add errors on `assets/manifest.js` for: an empty `CURRICULUM.title`; per course a missing `pitch`, `level` not in `LEVELS`, empty `outcomes` or `prerequisites`; per module a missing `intro`; per lesson `minutes` not a positive integer; a course slug equal to `index`, `progress` or `review`.
- [ ] **Step 6:** Run `npx vitest run tests/manifest.test.mjs && npm run validate`. Expected: tests PASS; validate reports 0 errors.
- [ ] **Step 7:** Commit: `manifest: course metadata, module intros, lesson minutes, course helpers`.

### Task 3: Exercise-only status rules

**Files:**
- Modify: `assets/runtime/progress.js` (`lessonStatus`)
- Modify: `assets/runtime/boot.js` (completion hint, around line 99)
- Test: `tests/progress.test.mjs`

**Interfaces:**
- Produces: `lessonStatus(p, id, exerciseIds = null) → { read, opened, started, passed, total, complete }`.
  - With `exerciseIds` (an array of block ids): `passed` = how many of those ids are passed in `p.blocks`; `total = exerciseIds.length`; `complete = total > 0 ? passed === total : read`.
  - Without it (fallback, kept for old callers): `total = p.lessons[id]?.counts?.exercise ?? null`; `passed` counts passed `p.blocks` with the `id-` prefix; `complete = total ? passed >= total : read`.
  - `started` = opened, or any `p.blocks` key with the `id-` prefix.
  - The read tick is no longer needed for `complete` when there are exercises (spec decision b).

- [ ] **Step 1: Write the failing tests:**

```js
it("counts only exercise ids", () => {
  P.recordBlock("d1b-03", true);   // a playground
  P.recordBlock("d1b-05", true);   // a stepper
  P.recordBlock("d1b-08", true);   // an exercise
  const st = P.lessonStatus(P.load(), "d1b", ["d1b-08", "d1b-09"]);
  expect(st).toMatchObject({ passed: 1, total: 2, complete: false, started: true });
});
it("is done when every exercise passes, without the read tick", () => {
  P.recordBlock("d1b-08", true); P.recordBlock("d1b-09", true);
  expect(P.lessonStatus(P.load(), "d1b", ["d1b-08", "d1b-09"]).complete).toBe(true);
});
it("no-exercise lesson is done only by the read tick", () => {
  expect(P.lessonStatus(P.load(), "x1a", []).complete).toBe(false);
  P.markRead("x1a");
  expect(P.lessonStatus(P.load(), "x1a", [])).toMatchObject({ complete: true, total: 0, passed: 0 });
});
```

Update the existing `records blocks and computes lesson status` test only where it asserts the old "read required" rule.

- [ ] **Step 2:** Run `npx vitest run tests/progress.test.mjs`. Expected: FAIL.
- [ ] **Step 3:** Implement the new `lessonStatus` signature in `progress.js`.
- [ ] **Step 4:** In `boot.js`, pass `[...article.querySelectorAll('section.block[data-block="exercise"]')].map(b => b.id)` as `exerciseIds`.
- [ ] **Step 5:** Run `npx vitest run && CHROME=… npm run smoke -- d1b`. Expected: PASS; smoke ok.
- [ ] **Step 6:** Commit: `progress: count exercise blocks only; done = all exercises passed`.

### Task 4: Progress statistics (pure functions)

**Files:**
- Create: `assets/runtime/stats.js`
- Test: `tests/stats.test.mjs`

**Interfaces:**
- Consumes: `lessonStatus` (Task 3).
- `PortalData` (produced by Task 6, used here as a plain object): `{ lessons: { [id]: { id, path, title, course /*slug*/, module /*slug*/, exercises: [{ id, kind }], cards: number } }, order: string[] /*lesson ids in manifest order*/, courses: { [slug]: { title, url, lessons: string[] } } }`.
- Produces (all pure; `at` defaults to `new Date()`):
  - `lessonState(p, L) → { state: "done"|"read"|"started"|"new", passed, total, lastActive: string|null }`, where `L` is a `PortalData.lessons` entry. `lastActive` = the latest of `p.lessons[id].opened` and the `lastSeen` of its blocks.
  - `courseStats(p, data, slug, at) → { lessonsDone, lessons, exercisesPassed, exercises, due }`
  - `continueTarget(p, data) → { id, fresh: boolean } | null`. The most recently active lesson that isn't done; else the first lesson not done in `data.order`; `fresh` when no lesson has any activity; `null` when all are done.
  - `dueCards(p, data, at) → string[]`: card ids in `p.cards` whose `due ≤ at` and whose lesson is in `data.lessons`.
  - `newCards(p, data) → number`: Σ `lessons[].cards` minus the seen cards of known lessons (never below 0).
  - `recentExercises(p, data, limit = 10) → [{ blockId, lessonId, kind, passed, attempts, lastSeen }]`: only ids listed in some lesson's `exercises`, newest `lastSeen` first.
  - `reviewHealth(p, data, at) → { inRotation, dueNow, lastGood: number|null }`; `lastGood` = the share of known cards with `lastGrade === "good"`, `null` when none.
  - `relativeDay(iso, at) → "today" | "yesterday" | "25 Nov"` (en-GB day month, UTC-independent: local date).
  - `pct(n, d) → number` (0 when `d` is 0).
  - The lesson id of a block or card id is the text before the first `-`.

- [ ] **Step 1: Write the failing tests** in `tests/stats.test.mjs`. Use a two-course `data` fixture: `a1a` (exercises `a1a-02`, `a1a-03`; cards 2), `a1b` (exercise `a1b-04`; cards 1), and `b1a` in course `b` (no exercises; cards 0). Tests:
  - `stats on empty progress`: with `empty()`, `continueTarget` → `{ id: "a1a", fresh: true }`; `courseStats(…, "a")` → `{ lessonsDone: 0, lessons: 2, exercisesPassed: 0, exercises: 3, due: 0 }`; `dueCards` → `[]`; `newCards` → `3`; `recentExercises` → `[]`; `reviewHealth` → `{ inRotation: 0, dueNow: 0, lastGood: null }`.
  - `continue prefers the most recently active unfinished lesson`: a1a opened yesterday, a1b `lastSeen` today and not done → `{ id: "a1b", fresh: false }`. With a1a and a1b done and b1a read → `null`.
  - `due counts only seen cards past due`: cards `a1a-05#0` due 1 hour ago, `a1a-05#1` due tomorrow → `["a1a-05#0"]`.
  - `recent exercises skip playgrounds and sort newest first`: blocks `a1a-01` (not an exercise), `a1a-02` (older), `a1b-04` (newer, attempts 2, failed) → ids `["a1b-04", "a1a-02"]`, first has `passed: false, attempts: 2`.
  - `ignores unknown ids`: blocks `1f-06`, cards `zz1-01#0` due, a lessons entry `1f` → no effect on any function's result.
  - `zero totals`: `pct(0, 0)` → `0`; `courseStats` for course `b` → `exercises: 0`, and b1a counts as done once read.
  - `relativeDay`: same day → "today", the day before → "yesterday", 2026-11-25 seen from 2026-11-27 → "25 Nov".
- [ ] **Step 2:** Run `npx vitest run tests/stats.test.mjs`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement `assets/runtime/stats.js` with the signatures above (browser-safe ES module, no DOM, imports only `./progress.js`).
- [ ] **Step 4:** Run `npx vitest run`. Expected: PASS.
- [ ] **Step 5:** Commit: `runtime: stats.js, pure progress statistics for the portal`.

### Task 5: One token set, light and dark, fonts

**Files:**
- Modify: `assets/styles.css` (the `:root` block at the top, the `:root[data-theme="light"]` block near line 517, and literal colours throughout)
- Modify: `assets/runtime/ui.js` (`applyTheme`, `toggleTheme`)
- Modify: `scripts/vendor.mjs`, `package.json` (devDependencies), `assets/vendor/fonts/` (new, committed like the other vendor output)
- Test: `tests/theme.test.mjs`

**Interfaces:**
- Produces: CSS custom properties `--bg --card --sunk --ink --dim --line --acc --acc-soft --on-acc --org --org-soft --ok --ok-soft --bad --bad-soft --code-bg --code-fg --sans --mono`, used by Task 6's markup.
- Produces: `applyTheme(theme?)` sets `data-theme` only when a saved or given choice exists, otherwise removes it; `toggleTheme()` flips relative to the theme in effect (`matchMedia("(prefers-color-scheme: dark)")` when no attribute is set).

Token values, verbatim from the artboard's `theme.css`:

| token | light (`:root`) | dark |
|---|---|---|
| bg / card / sunk | `#f4f5f8` / `#ffffff` / `#eef0f4` | `#101216` / `#181b22` / `#12151a` |
| ink / dim / line | `#161a22` / `#555c6b` / `#d6dae2` | `#e9ebef` / `#a5abb8` / `#2c313c` |
| acc / acc-soft / on-acc | `#2b55cf` / `#e4eafb` / `#ffffff` | `#8fa8ff` / `#1c2748` / `#0d1020` |
| org / org-soft | `#a8500a` / `#fbead8` | `#f0a868` / `#3a2613` |
| ok / ok-soft | `#1c6b3a` / `#e2f4e8` | `#86d6a0` / `#12301e` |
| bad / bad-soft | `#a32828` / `#fbe6e6` | `#ff9d9d` / `#391818` |
| code-bg / code-fg | `#161a22` / `#dfe3ea` | `#0b0d11` / `#dfe3ea` |

The dark values go in `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { … } }` and again in `:root[data-theme="dark"] { … }`. `--sans: "Inter", -apple-system, "Segoe UI", Roboto, sans-serif`; `--mono: "JetBrains Mono", "SF Mono", Menlo, Consolas, monospace`.

Aliases, once, right after the tokens: `--bg-alt, --bg-card → --card`; `--fg → --ink`; `--fg-dim, --fg-faint → --dim`; `--border → --line`; `--accent → --acc`; `--accent-dim → --acc-soft`; `--warn-bg/fg → --org-soft/--org`; `--tip-bg/fg → --acc-soft/--acc`; `--good-bg/fg → --ok-soft/--ok`; `--bad-bg/fg → --bad-soft/--bad`; `--*-border → color-mix(in srgb, <fg> 35%, var(--line))`; `--font-body → --sans`; `--font-mono → --mono`.

- [ ] **Step 1: Write the failing test** `tests/theme.test.mjs`. It reads `assets/styles.css`, extracts the custom properties of the first `:root {…}` (light) and of `:root[data-theme="dark"] {…}`, and asserts that the WCAG contrast is ≥ 4.5 for every pair in: `ink/bg ink/card dim/bg dim/card dim/sunk acc/bg acc/card acc/acc-soft on-acc/acc org/org-soft ok/ok-soft bad/bad-soft bad/card code-fg/code-bg`. It also asserts that the dark block inside `@media (prefers-color-scheme: dark)` equals the `[data-theme="dark"]` block.
- [ ] **Step 2:** Run `npx vitest run tests/theme.test.mjs`. Expected: FAIL (tokens missing).
- [ ] **Step 3:** Replace the old `:root` and `:root[data-theme="light"]` blocks with the token set, the dark blocks and the aliases. Change the header comment ("Dark-only") to describe the two themes.
- [ ] **Step 4:** Replace theme-dependent literal colours in `styles.css` (grep `#[0-9a-f]{3,6}\b|rgba?\(`) with tokens, or with `color-mix(in srgb, var(--token) N%, transparent)` for tints (the topbar background, the stepper highlight). Literal colours may stay only inside rules for code blocks (`pre`, Prism), which are dark in both themes.
- [ ] **Step 5:** Fonts: `npm i -D -E @fontsource/inter @fontsource/jetbrains-mono`. In `vendor.mjs`, copy the latin woff2 files (Inter 400/500/600/700, JetBrains Mono 400/600) to `assets/vendor/fonts/`, and record the versions in `VERSIONS.json`. Add `@font-face` rules (`font-display: swap`) at the top of `styles.css`. Run `npm run vendor`.
- [ ] **Step 6:** Update `ui.js` per the Interfaces above.
- [ ] **Step 7:** Run `npx vitest run && CHROME=… npm run check`. Expected: PASS. Open d1b in both themes (`npm run dev`) and confirm the stepper highlight and the callouts are readable in light.
- [ ] **Step 8:** Commit: `styles: one token set with real light and dark themes; vendored Inter and JetBrains Mono`.

### Task 6: Build generates the portal pages

**Files:**
- Create: `scripts/portal.mjs` (page renderers, imported by `build.mjs`)
- Modify: `scripts/build.mjs` (`lessonFacts`, call the portal build from `build()`)
- Modify: `assets/styles.css` (portal components: `.site-nav`, `.crumbs`, `.p-page`, `.p-card`, `.chip` (+`.acc .org .ok .bad`), `.p-bar`, `.p-row`, `.p-cols`, `.p-btn` (+`.pri`); sizes and spacing as in the artboard's `.n-*` rules)
- Modify: `.gitignore` (add `/index.html`, `/progress.html`, `/review.html`)
- Delete: `index.html`, `review.html` (committed versions), `assets/runtime/index.js`
- Test: `tests/portal.test.mjs`

**Interfaces:**
- Consumes: `courses()`, `CURRICULUM.title` (Task 2); token classes (Task 5).
- Produces in `build.mjs`: `lessonFacts(text, lessonId) → { goals: string[] /*inline HTML*/, blocks: number, exercises: [{ id, kind }], cards: number }`. It reuses `parseSource`; recall cards = the `### ` lines in recall blocks; a goal is rendered with `inline()`.
- Produces in `scripts/portal.mjs`:
  - `portalData(courses, facts) → PortalData` (shape in Task 4).
  - `renderNav(site, active) → string`, with `active ∈ "courses"|"review"|"progress"|null`. Markup: `<nav class="site-nav" aria-label="Main">`, `a.brand` → `/`, links Courses `/`, Review `/review.html` containing `<span class="chip org" data-slot="nav-due" hidden></span>`, Progress `/progress.html`, then `<span data-slot="theme"></span>`. The active link has `aria-current="page"`.
  - `renderCrumbs(trail) → string`, with `trail = [{ label, href? }]` → `<nav class="crumbs" aria-label="Breadcrumb">`, `/` separators, the last item without a link.
  - `renderHome(site, courses, facts)`, `renderCourse(course, facts)`, `renderModule(module, facts)`, `renderProgress(courses)`, `renderReview()` → full HTML documents.
  - `writePortal(root, courses, facts) → Promise<string[]>` (relative paths written).
- Every portal page: `<body data-page="home|course|module|progress|review">`, the nav, `<main class="p-page">`, `<script type="application/json" id="portal-data">` (`JSON.stringify` with `</` escaped as in `build.mjs`), and exactly one module script: `/assets/runtime/portal.js`. The exception is review, whose script is `/assets/runtime/review.js`.
- Slot convention: every learner-specific element has `data-slot="<name>"` plus `data-lesson`, `data-course` or `data-module="<course>/<module>"` where relevant. The static fallback text is the empty-progress state. Task 7 sets `data-filled` on every slot it handles.
- Page content and copy: as in spec §4 exactly. Static numbers come from `facts` and the manifest: "N lessons · about H h" (H = minutes / 60 rounded to the nearest half hour, at least "under 1 h"), "35 min · 10 exercises", "19 blocks · 10 exercises · 8 recall cards", the home heading side text "1 course" / "N courses". Omit any "0 exercises" or "0 recall cards" part.
- `review.html`: today's `<article class="lesson">` body copied verbatim, with `renderNav(site, "review")` in place of the old `.topbar`.

- [ ] **Step 1: Write the failing tests** `tests/portal.test.mjs` with a two-course fixture manifest (built in the test, not shipped):
  - `lessonFacts` on `tests/build.test.mjs`'s `SRC` fixture → the counts of its exercise and recall blocks, and `goals: ["a"]`.
  - `renderNav(site, "progress")`: contains exactly one `aria-current="page"`, on the Progress link; contains `data-slot="nav-due"`; contains no "Concept map" and no "Ask the tutor".
  - `renderCrumbs([{label:"Courses",href:"/"},{label:"A & B"}])`: escapes `&`; the last item is not a link.
  - `renderHome` for two courses: two course cards linking to `/content/<slug>/`, the heading side text "2 courses", no `/ 53`.
  - `renderCourse`: links to every module URL and every lesson path; lists outcomes and prerequisites; has crumbs `Courses / <title>`.
  - `renderModule`: one card per lesson with its goals; crumbs `Courses / <course> / <module>`; "Module 1 of 2".
  - Each page contains exactly one `<script type="module"` and one parseable `#portal-data`.
- [ ] **Step 2:** Run `npx vitest run tests/portal.test.mjs`. Expected: FAIL.
- [ ] **Step 3:** Implement `lessonFacts` in `build.mjs`. In `build()`, compute facts for every manifest lesson on every run, including `build -- <id>` and watch rebuilds; a source error there is reported like the render errors. Then call `writePortal`. The final log line reports portal pages too.
- [ ] **Step 4:** Implement `scripts/portal.mjs` and the portal CSS components.
- [ ] **Step 5:** Delete `index.html`, `review.html` and `assets/runtime/index.js`, and update `.gitignore`. In `review.js`, replace the `.topbar .nav-links` theme-button line with nothing for now (Task 7 wires the nav).
- [ ] **Step 6:** Run `npx vitest run && npm run build`. Expected: PASS; `index.html`, `progress.html`, `review.html`, `content/dsa/index.html` and `content/dsa/foundations/index.html` exist; `git status` shows none of them as untracked.
- [ ] **Step 7:** Commit: `build: generate portal home, course, module, progress and review pages`.

### Task 7: Portal runtime fills the slots

**Files:**
- Create: `assets/runtime/portal.js`
- Modify: `assets/runtime/review.js` (call `fillNav`)
- Modify: `assets/runtime/progress.js` (`load()` must survive a throwing `localStorage` getter, already partly handled; confirm)

**Interfaces:**
- Consumes: Task 4's functions; Task 6's markup, slot names and `#portal-data`; `exportJSON`, `importJSON`, `reset` and `load` from `progress.js`; `applyTheme`, `themeButton`, `toast` and `h` from `ui.js`.
- Produces: `export function fillNav(p, data)` (the due chip, hidden at 0, text "N due"; the theme button into `[data-slot="theme"]`), used by `review.js`. `portal.js` runs `applyTheme()`, `load()` once, parses `#portal-data`, calls `fillNav`, then the fillers for `document.body.dataset.page`, and sets `data-filled` on each slot.
- Behaviour per slot follows spec §4. The Continue card links to `L.path`; Retry links to `<path>#<blockId>`; the course CTA reads "Start" when the course state is new, else "Continue: <lesson title>". The accent border goes on the module page's lesson card for `continueTarget`.
- Export/Import/Reset: the same behaviour and copy as the deleted `index.js` (confirm text "Reset all progress (lessons, exercises, recall cards)?", toast "Exported progress.json — put it in progress/ for the tutor agent"). After an import or reset, reload.

- [ ] **Step 1:** Implement `portal.js` and wire `fillNav` into `review.js`.
- [ ] **Step 2: storage throws.** In `tests/progress.test.mjs` add `load survives a throwing localStorage`: define `globalThis.localStorage` with a getter that throws → `P.load()` equals `P.empty()`. Run `npx vitest run tests/progress.test.mjs`; fix `storage()`/`load()` if it fails.
- [ ] **Step 3:** Run `npm run dev` and open `/`, `/content/dsa/`, `/content/dsa/foundations/`, `/progress.html` and `/review.html`. Expected: no console errors, and `document.querySelectorAll("[data-slot]:not([data-filled])").length === 0` on each page.
- [ ] **Step 4:** Commit: `runtime: portal.js fills progress slots; export/import/reset on Progress`.

### Task 8: Validator covers the portal

**Files:**
- Modify: `scripts/validate.mjs`

**Interfaces:**
- Consumes: `courses()`; Task 6's markup contract.

- [ ] **Step 1:** Make validate fail first. Run `npm run validate`. Expected: errors "file exists on disk but is not in assets/manifest.js" for `content/dsa/index.html` and `content/dsa/foundations/index.html`.
- [ ] **Step 2:** Add the portal pages to `expected` (course and module `index.html` files under `content/`, plus root `index.html`, `progress.html` and `review.html`). The lesson checks run only on lesson pages.
- [ ] **Step 3:** Add a portal-page check for each of those files. It must have:
  - `body[data-page]`;
  - one `nav.site-nav` with exactly one `aria-current="page"`: on Courses for home, course and module pages; on Progress and Review for theirs;
  - `nav.crumbs` on course and module pages, and every crumb `href` resolving to a generated page;
  - on a course page, links to every module URL and lesson path of that course; on a module page, links to every lesson path of that module;
  - exactly one `<script type="module">` with the `src` for its page type;
  - `#portal-data` that parses as JSON;
  - no text matching `/\b\d+\s*\/\s*\d+\b/` outside `[data-slot]` elements.

  The summary line counts portal pages separately ("N lessons, M portal pages checked").
- [ ] **Step 4:** Run `npm run validate`. Expected: 0 errors. Then break one rule by hand (remove a module link in the generated course page), re-run without building (`node scripts/validate.mjs`), and expect 1 error. Rebuild.
- [ ] **Step 5:** Commit: `validate: portal page contract`.

### Task 9: Smoke covers the portal

**Files:**
- Modify: `scripts/smoke.mjs` (replace the `// --- index + review` section)
- No fixture file: the seeded progress is built in `smoke.mjs` from build facts, so it tracks the real lessons.

**Interfaces:**
- Consumes: `courses()`, `lessonFacts` (Task 6) to compute the fixture; Task 7 slot behaviour.

- [ ] **Step 1:** Write the portal smoke section. URLs = `/`, every course and module URL, `/progress.html`, `/review.html`. For each URL and each theme (`light`, `dark`, set by `localStorage["curriculum-theme"]` via `ctx.addInitScript`): no console or page errors, `nav.site-nav` present, and no `[data-slot]:not([data-filled])`.
- [ ] **Step 2: Seeded run.** Build the fixture: every exercise of the first lesson passed; the second lesson's first exercise with `attempts: 2, passed: false, lastSeen: now`; two cards of the first lesson due one hour ago. Seed it via `addInitScript` into `curriculum-progress-v3`. Assert:
  - the nav due chip text is "2 due";
  - home's Continue card links to the second lesson's path;
  - the DSA course page shows "1 of 2 lessons";
  - the first item in Progress's recent list contains the second lesson's first exercise id and "2 tries", and its Retry link ends `#<that id>`.
- [ ] **Step 3: Data buttons** on `/progress.html` (seeded):
  - Export: `page.waitForEvent("download")`, and the filename is `progress.json`.
  - Import: set `input[type=file]` to that downloaded file; after reload the due chip still says "2 due".
  - bad import: set a file containing `{"version":2}`, capture `page.on("dialog")`, and expect the message to contain "Import failed"; localStorage is unchanged.
  - Reset: accept the confirm; after reload the due chip is hidden and home's Continue card says "Start with".
- [ ] **Step 4: Phone width.** At viewport 390×844, for each portal URL: `document.documentElement.scrollWidth <= 390`.
- [ ] **Step 5:** Update the header comment of `smoke.mjs` to list the portal checks. Run `CHROME=… npm run check`. Expected: exit 0, ending `smoke: all good`.
- [ ] **Step 6:** Commit: `smoke: portal pages, both themes, seeded progress, data buttons, phone width`.

### Task 10: Docs

**Files:**
- Modify: `.claude/skills/site-contract/SKILL.md` (diagram, runtime map row for `index.html`/`review.html`, a new "Portal pages" section: URLs, slots, `portal.js`/`stats.js`, the status rules), `.claude/skills/site-contract/references/manifest.md` (new fields, `desc`/`time` removed, course = topic and module = section, procedures), `.claude/skills/curriculum-indexer/SKILL.md` (use `pitch` and summed minutes instead of `desc`/`time`), `CLAUDE.md` (Load-bearing files rows for `assets/manifest.js` and `assets/runtime/` only), `README.md` (if it describes the old index page).

- [ ] **Step 1:** Make the edits. Do not change CLAUDE.md's scope text (card #1).
- [ ] **Step 2:** Run `grep -rnE "topic\.desc|\.desc\b|0 / 53|runtime/index\.js|Dark-only" .claude CLAUDE.md README.md scripts assets --include=*.md --include=*.mjs --include=*.js --include=*.css`. Expected: no stale references (archive excluded).
- [ ] **Step 3:** Run the full gate: `npx vitest run && CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run check`. Expected: all tests pass; check exits 0.
- [ ] **Step 4:** Commit: `docs: portal pages, manifest fields, status rules`.
