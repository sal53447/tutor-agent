summary: Card #13 implementation plan: block titles and outline facts, a stored last block, build-rendered lesson chrome, a lesson-nav runtime, Source Serif 4 and per-type block looks without stripes, then the validate and smoke gates and a titles pass for d1a, d1b and d2b.

# Lesson page: goals, outline and block navigation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lesson pages get the portal nav, a sticky "Block N of M" bar with ‹ › block buttons, an "In this lesson" outline, a goals header, previous/next lesson cards, resume from the last block, and a distinct B-A look for each block type with no left-border stripes.

**Architecture:** `scripts/build.mjs` writes all chrome known at build time into each lesson page, reusing `renderNav`/`renderCrumbs` from `scripts/portal.mjs`. A new runtime module, `assets/runtime/lesson-nav.js`, handles what depends on scrolling and progress (current block, marks, resume, keys), and `boot.js` calls it. `progress.js` gains one additive field, `lessons[id].at`.

**Tech Stack:** Node ≥ 20 ES modules, marked, KaTeX, vitest, parse5 (validator), playwright-core (smoke), `@fontsource/*` woff2.

**Spec:** `docs/superpowers/specs/2026-11-28-lesson-page-goals-outline-design.md` (read it with this plan; §-numbers below refer to it).

## Global Constraints

- No template engine and no new runtime dependency. HTML is string-built as in `build.mjs`/`portal.mjs`. The one new devDependency is `@fontsource/source-serif-4`, pinned to an exact version like the others.
- Exactly one module script per lesson page: `<script type="module" src="/assets/runtime/boot.js">`. JSON data goes in `<script type="application/json">`.
- Lesson ids, block ids (`<lessonId>-NN`), card keys (`<blockId>#<i>`) and the v3 store shape stay unchanged. `lessons[id].at` is optional and additive, with no version bump.
- Tokens: use the portal names (`--bg --card --sunk --ink --dim --line --acc --acc-soft --on-acc --org(-soft) --ok(-soft) --bad(-soft) --code-bg --code-fg --sans --mono`) plus a new `--serif`. Text must be ≥ 4.5:1 in both themes (`tests/theme.test.mjs`). Touch targets must be ≥ 44px.
- Fonts: Source Serif 4 for lesson `h1`–`h3` and reading text; Inter (`--sans`) for labels, buttons, nav, outline and widget chrome; JetBrains Mono (`--mono`) for code. Code blocks and editors stay dark in both themes.
- Lesson pages must not use `border-left` stripes or other accent borders (§4, anti-goals).
- Pages must work at 390px wide with no horizontal page scroll. The breakpoint for the one-column layout is 900px.
- Fixture pages (`body[data-fixture]`) never write progress.
- Do not touch the `find-the-bug-exercises-ai-era-as` worktree. Smoke already picks a free port, so don't hard-code 8080.
- Copy that the spec fixes (use it verbatim):
  - "In this lesson", "Block N of M", "M blocks", "Reading position", "Previous block", "Next block"
  - "After this lesson you can:", "Mark as read", "Continue at block N · <name>", "Jump", "Start from the top"
  - "Previous lesson", "Next lesson", "Back to <module>", "Lesson n of N · about X min · K exercises", "P of K exercises passed"
  - "Practice k: <name>", "Not yet", "✗ N tries", "✓ Passed", "Runs in the page", "Recall · N cards"
  - "Predict the output", "Fix the code", "Complete the function", "Pick the answer", "Recall cards (N)", "Reading"
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **A lesson with no `goals` frontmatter** (fixture pages, a draft lesson): the header must omit "After this lesson you can:" entirely. It must not show an empty list. Pinned in Task 3.
2. **A stored `at` that no longer exists** (a block was removed or renumbered after the learner's visit): the resume offer and the portal Continue link must ignore it and fall back to the lesson top. They must not show "block undefined" or link to a dead anchor. Pinned in Tasks 2 and 4.
3. **Opening a lesson via a `#d1b-09` link** (outline, the portal's Retry, the Continue card): it lands below the sticky bar, shows no resume offer, and the bar reads "Block N" for that block. Pinned in Tasks 4 and 7.
4. **Keys typed inside an editor, an answer box or a focused stepper:** J/K and the arrows must not move the page. Pinned in Task 4.
5. **A `title=` with Markdown, quotes or `<`** (`title="Why \`lo < hi\`"`): escaped in attributes and rendered inline in the outline, with no broken HTML. Pinned in Task 1.

---

### Task 1: Block titles and outline facts

**Files:**
- Modify: `scripts/build.mjs` (`parseSource` attrs already parse `title="…"`; add naming + outline; extend `lessonFacts`)
- Modify: `.claude/skills/content-format/SKILL.md` (document `title=`, fallback, giveaway rule)
- Test: `tests/build.test.mjs`

**Interfaces:**
- Produces: `export function blockName(b): string`, which returns inline HTML for one parsed block `{type, num, attrs, body}`.
- Produces: `export function lessonOutline(blocks, lessonId): Array<{ id: string, n: number, type: string, html: string, text: string }>`. `n` is 1-based in reading order; `text` is `html` with the tags stripped and entities decoded.
- Produces: `lessonFacts(text, id)` also returns `outline` (the same array).
- Produces: a source error `#NN <type>: title= is empty` when `title=""`.

- [ ] **Step 1: Write failing tests** in `tests/build.test.mjs`, `describe("outline")`:
  - `title wins`: `::: stepper #02 kind=array title="Watch it run"` → `html` is "Watch it run".
  - `concept uses its first heading`: the `## Heading` block → "Heading". A concept without a heading → "Reading".
  - `exercise kinds`: predict/fix/complete/mcq → "Predict the output" / "Fix the code" / "Complete the function" / "Pick the answer".
  - `recall counts cards`: two `###` → "Recall cards (2)".
  - `labels`: an untitled playground → "Try it". A bridge with `tag="Midpoints"` → "Midpoints".
  - `numbers follow reading order`: blocks `#01, #09, #03` give `n` = 1, 2, 3, and ids `x1a-01, x1a-09, x1a-03`.
  - `title markdown is inline and escaped`: `title="Why \`lo < hi\`"` → `html` contains `<code>lo &lt; hi</code>`, and `text` is "Why lo < hi".
  - `empty title is a source error`: `title=""` throws `/title= is empty/`.
  - `lessonFacts carries outline`: `lessonFacts(SRC, "x1a").outline.length === lessonFacts(SRC, "x1a").blocks`.
- [ ] **Step 2: Run** `npx vitest run tests/build.test.mjs`. Expected: the new tests FAIL (`blockName` is not exported).
- [ ] **Step 3: Implement** `blockName`, `lessonOutline` and the empty-title check in `build.mjs`. Build names with `inlineNoMath`. A concept heading is the first line matching `/^#{2,3}\s+(.*)$/` in the body. The fallback label is `b.attrs.tag || DEFAULT_TAGS[b.type]`. Raise the empty-title error inside `renderBlockBody` and in `lessonOutline`, using `SourceError(b.line, …)` so it carries a line number.
- [ ] **Step 4: Run** `npx vitest run tests/build.test.mjs`. Expected: PASS.
- [ ] **Step 5: Document** `title=` in the content-format skill's block-attributes part. Cover: optional on any block, shown in the outline and as the block's heading (concepts keep their `##`), the fallback order from §3, and the giveaway rule: "an exercise title is visible before the learner starts: name the task, not the bug or pattern ('Fix the loop', not 'Fix the lo = mid infinite loop')".
- [ ] **Step 6: Commit** `build: optional title= and lesson outline facts`.

### Task 2: Stored position and the portal Continue link

**Files:**
- Modify: `assets/runtime/progress.js`, `assets/runtime/stats.js`, `scripts/portal.mjs` (`portalData`), `assets/runtime/portal.js` (`fillContinue`)
- Test: `tests/progress.test.mjs`, `tests/stats.test.mjs`, `tests/portal.test.mjs`

**Interfaces:**
- Consumes: `lessonFacts(...).outline` (Task 1).
- Produces: `export function setPosition(id: string, blockId: string): store`. Sets `p.lessons[id].at = blockId`, creating the lesson entry as `touchLesson` does, and saves.
- Produces: `export function recordBlock` (existing) now also dispatches `document.dispatchEvent(new CustomEvent("progress:block", { detail: { id: blockId } }))` when `globalThis.document` exists.
- Produces: `continueTarget(p, data)` returns `{ id, fresh, at }`. `at` is `p.lessons[id]?.at` only if `data.lessons[id].outline` contains that id, else `null`.
- Produces: `portalData` lessons gain `outline: [{ id, n, text }]`.

- [ ] **Step 1: Write failing tests:**
  - progress: `setPosition stores at`. `setPosition("d1b", "d1b-05")` then `load().lessons.d1b.at === "d1b-05"`.
  - progress: `exports with at re-import`. Also: a v3 export **without** `at` imports, and `lessonStatus` is unchanged.
  - stats: `continueTarget carries at`. The seeded `at: "x1a-02"` → `{ id: "x1a", at: "x1a-02" }`.
  - stats: `continueTarget drops a stale at`. `at: "x1a-99"`, which isn't in the outline, → `at: null`.
  - portal: `portalData has outline`. `data.lessons.x1a.outline[0]` equals `{ id: "x1a-01", n: 1, text: "Heading" }`.
- [ ] **Step 2: Run** `npx vitest run tests/progress.test.mjs tests/stats.test.mjs tests/portal.test.mjs`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement** `setPosition`, the `recordBlock` event, the `continueTarget` field and the `portalData` outline. In `fillContinue`, when the target has `at`, the link `href` becomes `<path>#<at>` and the meta line appends ` · block <n>`, with `n` taken from the outline entry.
- [ ] **Step 4: Run** the same command. Expected: PASS. Then run `npx vitest run`. Expected: all PASS.
- [ ] **Step 5: Commit** `progress: lessons[id].at, setPosition; portal Continue links to the stored block`.

### Task 3: Lesson chrome rendered by the build

**Files:**
- Modify: `scripts/build.mjs` (`renderLesson`, `renderBlockBody` label row, `build()` passes context)
- Modify: `assets/runtime/widgets/plot.js:77` (anchor `:scope > .block-label` instead of `.tag`)
- Modify: `tests/fixtures/lesson-src.expected.html` (regenerate)
- Test: `tests/build.test.mjs`, `tests/math.test.mjs`

**Interfaces:**
- Consumes: `renderNav(site, active)` and `renderCrumbs(trail)` from `scripts/portal.mjs`; `lessonOutline` (Task 1).
- Produces: `renderLesson(text, lesson, ctx = null)`, where `ctx` is
  `{ site: { title }, course: { title, url }, module: { title, url }, index: number /*1-based in module*/, count: number, prev: lesson|null, next: lesson|null, cardKeys: { [lessonId]: string[] } }`.
  When `ctx` is `null` (fixtures, unit tests), the page has the bar and outline but no `nav.site-nav`, no breadcrumb links and no pager.
- Produces this page markup, which Tasks 4–7 rely on:
  - `div.lesson-bar` with `nav.crumbs`, `button.bar-prev[aria-label="Previous block"]`, `span[data-part="pos"][aria-live="polite"]` (static text "M blocks"), `button.bar-next[aria-label="Next block"]`, `div.p-bar[role="progressbar"][aria-label="Reading position"]`
  - `div.lesson-layout` > `nav.lesson-outline[aria-label="In this lesson"]` > `details[open]` > `summary` "In this lesson (M)" + `ol` > `li[data-block-id]` > `a[href="#<id>"]` "<n> <html>" + `span.mark`
  - `article.lesson` > `header`: `div.lesson-meta` (with `span[data-part="exercises"]`), `h1`, optional `p` "After this lesson you can:" + `ul.lesson-goals`, `label.read-tick` > `input[type=checkbox]`, `div.resume[hidden]`
  - each `section.block` (not concept) starts with `div.block-label` > `span.block-label-text` "Block N · <label>" + `span.block-chips`, then `h3.block-title` when there is a `title=` (exercise: always `h3.block-title` "Practice k: <name>")
  - `nav.lesson-pager[aria-label="Lessons"]` with `a.pager-prev` and `a.pager-next`, each holding `span.dir` + `span.title`
  - `<script type="application/json" id="lesson-data">` `{ "lessons": { "<id>": { "cardKeys": [...] } }, "outline": [{ id, n, type, text }] }`

- [ ] **Step 1: Write failing tests** in `tests/build.test.mjs`, `describe("lesson chrome")`, using a `ctx` built from a two-lesson fake module:
  - `nav and crumbs`: contains `nav class="site-nav"` with `aria-current="page"` on Courses. The crumbs link the course URL and module URL, and end with the lesson title as plain text.
  - `bar`: contains `data-part="pos"` with the text `${M} blocks`, plus both block buttons.
  - `outline lists every block in order`: the `href="#x1a-..."` sequence equals the article's `section.block` id sequence.
  - `header`: the meta reads `Lesson 1 of 2 · about 25 min · 1 exercise`, and the goals list has one `<li>` per goal.
  - `no goals, no goals list`: with frontmatter lacking `goals`, neither "After this lesson you can:" nor `lesson-goals` appears.
  - `goals render math`: goal `know $x$` → the header contains `katex`, and the page links the KaTeX CSS.
  - `label row replaces .tag`: no `<div class="tag">` is a direct child of a block. A stepper shows `Block 2 · Step through`. An exercise has `h3 class="block-title">Practice 1: `.
  - `pager`: prev null → `Back to <module title>` linking the module URL. Next → `Next lesson` + the next title.
  - `fixture mode`: `renderLesson(SRC, lesson)` with no ctx → no `site-nav`, no `lesson-pager`, still `lesson-outline`.
  - `lesson-data`: it parses, and `outline.length` is M.
- [ ] **Step 2: Run** `npx vitest run tests/build.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `build()` builds `ctx` per lesson from `courses()` (module position, `neighbours(id)`) and `facts` (all `cardKeys`).
  - Goals render with `inline()` (math allowed) before `mathUsed` is read.
  - Callout `.tag` divs stay as they are; only the block-level `.tag` becomes `.block-label`.
  - Update `plot.js`'s anchor.
- [ ] **Step 4: Regenerate the golden page and review the diff by eye:** `node -e "import('./scripts/build.mjs').then(async m=>{const {SRC}=await import('./tests/fixtures/lesson-src.mjs');(await import('node:fs')).writeFileSync('tests/fixtures/lesson-src.expected.html', m.renderLesson(SRC,{id:'x1a',title:'T',src:'src/x.md',topic:{title:'Topic'}}))})"`. The diff should show only chrome and label-row changes.
- [ ] **Step 5: Run** `npx vitest run`. Expected: all PASS.
- [ ] **Step 6: Commit** `build: lesson pages carry nav, bar, outline, goals header, pager`.

### Task 4: Lesson runtime: current block, marks, resume, keys

**Files:**
- Create: `assets/runtime/lesson-nav.js`
- Modify: `assets/runtime/boot.js`: remove the topbar, id line, footer cards, mark-read creation and lesson keys; wire the read tick in the generated header; fill the nav via `fillNav` from `./portal.js`, using `#lesson-data`; call `mountLessonNav`; write "P of K exercises passed" into `[data-part="exercises"]` once any exercise was attempted
- Test: `tests/lesson-nav.test.mjs`

**Interfaces:**
- Consumes: Task 3's markup and `#lesson-data`; `setPosition`, `load` and the `progress:block` event (Task 2).
- Produces these pure functions, tested in node:
  - `currentIndex(tops: number[], line: number): number`. Returns the last index whose top ≤ `line`, or −1.
  - `outlineMark(p, blockId: string, type: string): "passed" | "tried" | "done" | null`. Exercise: passed → "passed", attempts > 0 → "tried". Playground or stepper with a record → "done". Otherwise `null`.
  - `resumeOffer(p, lessonId, outline, hash: string): { id, n, text } | null`. Returns `null` when the hash is non-empty, `at` is missing, `at` isn't in the outline, or `at` is the first block.
  - `isTypingTarget(el): boolean`. True inside `input, textarea, select, [contenteditable], .editor, .st, .card`.
- Produces: `mountLessonNav(doc, { lessonId, outline, fixture }): void` (DOM wiring, §5).

- [ ] **Step 1: Write failing tests** in `tests/lesson-nav.test.mjs`:
  - `currentIndex`: `([100, 400, 900], 50) → -1`, `(…, 400) → 1`, `(…, 5000) → 2`.
  - `outlineMark`: exercise `{passed:true}` → "passed"; `{passed:false, attempts:2}` → "tried"; stepper recorded → "done"; concept → null.
  - `resumeOffer`: null with hash `"#x1a-02"`; null when `at` is the first block; null for stale `at: "x1a-99"`; else `{ id: "x1a-03", n: 3, text: … }`.
  - `isTypingTarget`: true for an element inside `.st` (use a minimal fake with `closest`); false for `body`.
- [ ] **Step 2: Run** `npx vitest run tests/lesson-nav.test.mjs`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement the pure functions**, then `mountLessonNav`:
  - **Current block:** use `currentIndex` on `section.block` `getBoundingClientRect().top` against the bar's bottom + 8px, recomputed on `scroll` and `resize` (rAF-throttled). At −1 the bar reads "M blocks" and its fill is 0. Otherwise it reads "Block N of M", fills N/M, and sets `aria-current="location"` on the outline entry.
  - **‹ ›:** `scrollIntoView` to the neighbour block (`behavior` "smooth" unless `matchMedia("(prefers-reduced-motion: reduce)")`), disabled at the ends. J or → goes forward, K or ← goes back, ignored when `isTypingTarget(e.target)`.
  - **Marks:** set every `li .mark` from `outlineMark` (text ✓ or ✗, class `passed|tried|done`) on load and on `progress:block`.
  - **Position:** `setPosition` when the current block changes, throttled to ≥ 1000 ms. Skip it when `fixture` is set or while a resume offer is unanswered.
  - **Resume:** when `resumeOffer` is non-null, fill and unhide `.resume` with "Continue at block N · <text>", a "Jump" button (scrolls, answers) and "Start from the top" (hides, answers). The offer also counts as answered when the current block reaches `n`.
  - Set `scroll-margin-top` from the measured bar height on `article.lesson > section.block` (CSS variable `--bar-h` set on `:root`).
- [ ] **Step 4: Rewrite boot.js** per Files. Keep Prism, widget mounting, copy buttons and heading anchors unchanged.
- [ ] **Step 5: Run** `npx vitest run`, then `npm run build && npm run dev` (any free `PORT=`). Open `/content/dsa/foundations/d1b-binary-search.html`: › moves "Block 1 of 18" → "Block 2 of 18", and the console is clean.
- [ ] **Step 6: Commit** `runtime: lesson-nav (current block, marks, resume, keys); boot.js stops building chrome`.

### Task 5: Fonts and block looks

**Files:**
- Modify: `package.json` (add `@fontsource/source-serif-4`, exact version), `scripts/vendor.mjs` (copy `source-serif-4-latin-400-normal.woff2`, `-600-normal`, `-400-italic`, licence), `assets/styles.css`
- Modify: `assets/runtime/widgets/exercise.js` (kind and status chips go into `.block-chips`; status copy "Not yet" / "✗ N tries" / "✓ Passed"; keep the `.passed` class), `playground.js` (chip "Runs in the page" in `.block-chips`), `recall.js` (label text "Recall · N cards" in `.block-label-text`'s label part; flash-card wrapper class `recall-card`), `stepper.js` (◀ ▶ ↺ ⏸ become inline stroke SVGs. Visible button text stays "Back", "Next step", "Play"/"Pause", and Restart becomes `aria-label="Restart"`)
- Test: `tests/theme.test.mjs` (add `--serif` presence and any new token pairs)

**Interfaces:**
- Consumes: the Task 3 markup (`.block-label`, `.block-chips`, `.block-title`, `.lesson-*` classes).
- Produces: the CSS for every class in Task 3's markup list, plus `--serif: "Source Serif 4", Georgia, "Times New Roman", serif` on `:root`.

- [ ] **Step 1: Write the failing test** in `tests/theme.test.mjs`: `styles.css declares --serif and @font-face for Source Serif 4 400, 600, 400 italic`. (The stripe ban is a validate rule, Task 6.)
- [ ] **Step 2: Run** `npx vitest run tests/theme.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Vendor the font.** Run `npm install -D @fontsource/source-serif-4@<exact>` and `npm run vendor`. Expected: three new woff2 files plus `LICENSE-source-serif-4.txt` in `assets/vendor/fonts/`.
- [ ] **Step 4: Write the CSS** following the spec's §1 layout and the §4 table:
  - Make the lesson bar sticky.
  - Lay out two columns ≥ 900px, with the outline sticky under the bar and `max-height: calc(100vh - var(--bar-h))`.
  - Below 900px: one column, `details` closed by default (boot removes `open` when `matchMedia("(max-width: 899px)")`), crumbs reduced to the course link.
  - Typography: serif reading text 19px/1.7, `h1` 44px (32px on a phone), `h2` 28px, `h3` 22px.
  - Containers per type as in the §4 table.
  - Remove every `border-left` rule, and replace literal colours in lesson and widget CSS with tokens.
- [ ] **Step 5: Update the widgets** per Files.
- [ ] **Step 6: Run** `npx vitest run`, then `npm run build`, and look at d1b in both themes at 1280px and 390px in a dev server. Every block type should look distinct per §4, with no stripes.
- [ ] **Step 7: Commit** `styles: Source Serif 4, B-A block looks per type, no stripes`.

### Task 6: Validator: lesson page contract

**Files:**
- Modify: `scripts/validate.mjs` (lesson section at about line 95–260), `.claude/skills/site-contract/SKILL.md` (§ "Rendered page contract" and "Runtime map": build-rendered chrome, `lesson-nav.js`, `lessons[id].at`, `#lesson-data`), `.claude/skills/site-contract/references/widgets.md` (label row and chips)

**Interfaces:**
- Consumes: Task 3's markup and the `facts`/`neighbours` from the manifest the validator already imports.

- [ ] **Step 1: Make it fail first.** After Task 3, `npm run validate` reports nothing wrong for the new chrome. Add these rules, each an `E(...)`:
  - exactly one `nav.site-nav` with `aria-current` on the Courses link;
  - a `div.lesson-bar` whose `nav.crumbs` links the course and module URLs;
  - `[data-part="pos"]` text equals `${M} blocks`;
  - a `nav.lesson-outline` with exactly M links whose `href`s equal `#` + the article block ids in order;
  - the `ul.lesson-goals` item count equals the frontmatter `goals` count, read from `src` via `parseSource`;
  - `a.pager-prev`/`a.pager-next` hrefs equal the `neighbours()` paths, or the module URL at an end;
  - `#lesson-data` parses as JSON;
  - every non-concept block's first child is `div.block-label`. This replaces the bridge/review `.tag` warning at line 179;
  - once per run, not per page: `assets/styles.css` has no match for `/border-left(-width)?\s*:\s*[^;]*[1-9]\d*px/` (the error names the line).
  Keep the legacy-chrome ban (`topbar`, `lesson-footer`, `lesson-id`, `mark-done`).
- [ ] **Step 2: Prove each rule bites.** Hand-edit a built `content/…/d1b-*.html`: delete one outline `<li>`, run `node scripts/validate.mjs d1b`, and expect the outline error. Then rebuild.
- [ ] **Step 3: Run** `npm run validate`. Expected: 0 errors.
- [ ] **Step 4: Update the docs** per Files.
- [ ] **Step 5: Commit** `validate: lesson page contract for nav, bar, outline, goals, pager`.

### Task 7: Smoke: navigation, resume, phone width

**Files:**
- Modify: `scripts/smoke.mjs` (lessons loop at about line 333; portal seeded run at about line 140), `CLAUDE.md` (Load-bearing files row for `assets/runtime/`: name `lesson-nav.js`, and say `boot.js` no longer renders chrome)

**Interfaces:**
- Consumes: Task 3's markup and Task 4's behaviour.

- [ ] **Step 1: Swap the waits.** Replace `nav.topbar`/`footer.lesson-footer` with `nav.lesson-outline` and `nav.lesson-pager`. Keep every widget click as it is.
- [ ] **Step 2: Add per-lesson checks before the widget clicks**, each a `fail(l.id, …)`:
  - click `.bar-next` → `[data-part="pos"]` becomes "Block 1 of M", then "Block 2 of M" on a second click;
  - click outline entry 3 → "Block 3 of M" and `li[aria-current="location"]` is entry 3;
  - press `j` with `body` focused → the position becomes 4; `k` → 3;
  - focus a playground editor and press `j` → the position doesn't change.
- [ ] **Step 3: Add checks after the widget clicks:** every exercise's outline `li .mark` has class `passed`.
- [ ] **Step 4: Resume.** In a fresh page, seed `lessons[<id>].at = <5th block id>` (the same seeding helper the portal run uses), load the lesson without a hash, and expect `.resume` to be visible with "Continue at block 5". Click Jump → "Block 5 of M". Load `path#<3rd block id>` → `.resume` stays hidden, and the position reads "Block 3 of M" (Review Focus 3).
- [ ] **Step 5: Phone width.** At 390×844, check `document.documentElement.scrollWidth <= 390`, the outline `details` isn't open, and `.lesson-bar` is visible. Do this in both themes for the first lesson.
- [ ] **Step 6: Portal.** In the seeded portal run, set `at` on the continue lesson and check that the Continue link's `href` ends with `#<at>`.
- [ ] **Step 7: Run** `CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run check`. Expected: "smoke: all good". Every lesson line still lists its playgrounds, exercises, steppers and recall.
- [ ] **Step 8: Commit** `smoke: block navigation, outline marks, resume, phone width`.

### Task 8: Titles for d1a, d1b, d2b, and the full check

**Files:**
- Modify: `src/dsa/foundations/d1a-big-o.md`, `src/dsa/foundations/d1b-binary-search.md`, `src/dsa/hashing-linear/d2b-two-pointers.md` (block lines only)

- [ ] **Step 1: Dispatch one `content-author` agent.** Brief: "Read `.claude/skills/content-format/SKILL.md` (the `title=` part). Add `title="…"` to every non-concept block line in d1a, d1b and d2b. Change nothing else. Titles are at most about 40 characters, describe what the block does ('Watch it run: lower bound', 'Try it: break the loop'), and follow the giveaway rule for exercises. Then run `npm run build && npm run validate` and report the titles as a list per lesson." Report its token cost (CLAUDE.md cost rule).
- [ ] **Step 2: Read the titles list.** Check by hand that no exercise title names its bug or pattern, and fix any that do.
- [ ] **Step 3: Run** `npx vitest run` and `CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run check`. Expected: all tests pass, validate shows 0 errors, snippets pass, and smoke prints "all good".
- [ ] **Step 4: Commit** `content: block titles for d1a, d1b, d2b`.
