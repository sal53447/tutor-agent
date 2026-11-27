summary: Card #12 design: build.mjs generates portal home, course, module and progress pages from a richer manifest, a small runtime script fills in learner progress, and one light/dark token set replaces today's dark-first theme.

# Portal shell: home, course, module and progress pages (card #12)

Status: for Pouyan's review · 2026-11-27 · branch `portal-shell-home-course-module`

## Intent

Today the site's front door is one hand-written `index.html` built around a single topic: a hero, a search
box, a lesson tree and the Export/Import/Reset buttons. Its counter still says "0 / 53", left over from the
archived first curriculum. Pouyan approved a portal layout (artboard
https://claude.ai/artifact/K8TH83BJv8hVRGJgTvXti2, tab "Portal, today, components", direction A:
P1-Portal, P2-Course-DSA, P3-Module, P7-Progress). It treats the site as a set of courses with modules,
puts "continue" and "due today" first, and gives progress its own page.

This card builds that shell, so the next cards (lesson page, review page, concept map) slot into a site
that already has a nav, breadcrumbs, course and module pages, and real light and dark themes. It ships with
the one real course (DSA, two lessons) and must read correctly with that little content.

## Goals

1. `assets/manifest.js` carries course metadata (pitch, level, outcomes, prerequisites), a module intro
   and lesson minutes. Modules are today's sections. Several courses work by adding data only.
2. `scripts/build.mjs` generates the portal home, one course page per course, one module page per module,
   and a progress page, plus the shared top nav and breadcrumbs.
3. Export / Import / Reset move from home to Progress.
4. One token set with real light and dark themes. Faint text reaches ≥ 4.5:1. The stale "0 / 53" goes away.
5. Validate and the Chrome smoke test cover the new pages. `npm run check` is clean.

## Non-goals (this card)

- Lesson page redesign (next card). Lesson pages only pick up the new tokens and theme behaviour; their
  layout and `boot.js` topbar stay as they are.
- Review page redesign and concept map page. Review is linked in the nav (see Nav) but its body is unchanged.
- CLAUDE.md scope change (card #1). The site name stays neutral (see Nav).
- Anything on the artboards that no data supports (decided 2026-11-27, option b): planned or unwritten
  lessons and modules, module locking and "module check", the course project, streak, concept mastery,
  "answered Good first time", "last export", "block N of M" reading position, "Ask the tutor".

## Anti-goals (a failure even if it works)

- **Placeholder content in a public repo.** No invented courses, lessons, counts or durations. With one
  course and two lessons the portal shows exactly that, without empty grids or "coming soon" rows.
- **Numbers that lie.** Every number shown comes from the manifest, the lesson sources, or the learner's
  saved progress. If it can't be computed, it isn't shown.
- **Per-lesson hand edits.** Adding a lesson or course must not need HTML or runtime changes; it's manifest
  data plus the lesson source, as today.
- **Breaking progress.** Lesson ids, block ids, card keys and the v3 localStorage shape don't change.
  Existing exports still import.

## Constraints

- Deterministic build, no new runtime dependency, no template engine (string building as in `build.mjs`).
- Public repo: no personal data in generated pages; progress stays in the browser and in the gitignored
  `progress/progress.json`.
- `progress/` is already the gitignored export folder, so no generated page may live at `/progress/`.
- ES modules need http://; the dev server stays the way to open the site. It already serves `dir/` as
  `dir/index.html`.
- Accessibility as drawn: text ≥ 4.5:1 in both themes, touch targets ≥ 44px, real links and buttons,
  works at phone width (cards stack, nav wraps).
- Cost discipline from CLAUDE.md: mechanical work goes in scripts.

## Approaches considered

- **A. The build writes complete pages; a small browser script fills in progress. (Chosen by Pouyan.)**
  `build.mjs` writes everything known at build time as HTML; personal numbers sit in marked slots that one
  runtime module fills from localStorage. The validator can check structure from files alone; the smoke
  test checks that the slots fill. Trade-off: page structure lives in the build and progress logic in the
  runtime.
- **B. Empty shells plus a `catalog.json`; the browser draws everything** (today's `index.js`, scaled up).
  The drawing code lives in one place, but the validator can't see page content, the card's "build.mjs
  generates" becomes "the browser does", and with JS off pages are blank.
- **C. Like A with a template library.** Cleaner to read, but it adds a dependency and a second way of
  writing HTML next to the renderer's string building.

## Decisions made with Pouyan (2026-11-27)

| question | decision |
|---|---|
| Artboard elements with no data behind them | **(b)** Ship what real data supports, plus minutes per lesson (manifest) and a recent-exercises list (from stored progress). The rest is left out without empty slots. |
| Review in the nav | **(c)** Shown on every page with a live due count ("Review · 3 due"), linking to today's review page. |
| Site name in the nav | **(a)** A manifest `title` field, starting value "Tutor". Card #1 can rename it in one line. |
| Build approach | **A** (above). |
| Smoke can't run here (no Google Chrome on the dev server) | **(a)** This card adds a `CHROME=<path>` fallback to `smoke.mjs` (see Gates). |
| When a lesson counts as done | **(b)** Done = every exercise in it passed. The "Mark as read" tick only decides "done" for a lesson with no exercises; otherwise it shows as "read" (half-done). |

## Design

### 1. Manifest

The tree keeps its keys (`topics[].sections[].lessons[]`). Keeping the keys avoids a migration through
`boot.js`, `review.js`, the validator, the indexer skill and tests. In the UI and the docs a topic is a
**course** and a section is a **module**. The derived helpers gain names that say so (see below), and
`references/manifest.md` documents the mapping.

```js
export const CURRICULUM = {
  title: "Tutor",                                   // site name in the nav (NEW meaning; was a long tagline)
  topics: [{                                        // = courses
    id: "dsa", slug: "dsa",
    title: "Data structures & algorithms in JavaScript",
    mark: "{ }",                                    // NEW, optional: 1–3 characters for the course tile
    pitch: "For an engineer coming from Python. …", // NEW: 1–2 sentences, course card + course header
    level: "intermediate",                          // NEW: beginner | intermediate | advanced
    outcomes: ["Read a loop nest and state its Big-O …", …],   // NEW: "You will be able to"
    prerequisites: ["Fluent programming in Python", …],        // NEW: "Before you start"
    bridge: "…",                                    // kept: the "Coming from Python" line under prerequisites
    runs: "browser",                                // kept: shown as a chip ("Code runs in the page")
    sections: [{                                    // = modules
      slug: "foundations", title: "Foundations",
      intro: "How to measure an algorithm, and the first one worth measuring.",  // NEW: module header
      lessons: [
        { id: "d1a", file: "d1a-big-o.html", title: "Big-O by counting operations", minutes: 35 },  // NEW minutes
        { id: "d1b", file: "d1b-binary-search.html", title: "Binary search and its invariant", minutes: 25 },
      ],
    }],
  }],
};
```

- **Removed:** `desc` (replaced by `pitch`; the lesson-count number word and its validator rule go, since
  counts are now computed) and `time` (replaced by the sum of lesson `minutes`).
- **Content of the new DSA fields:** outcomes and prerequisites come from today's `index.html` hero and the
  artboard text, trimmed to what the two written lessons and the course actually promise. Minutes for d1a
  and d1b are starting estimates (artboard: 35 and 25) for Pouyan to adjust. Outcomes that only later
  lessons will deliver ("pick the right structure: … heap, tree") are left out until those lessons exist.
- **New helpers** next to the existing ones: `courses()` (topics with derived `modules`, `lessons`,
  `minutes`, `url`), `courseOf(id)`, `moduleUrl(topic, section)`. `allLessons()`, `findLesson()` and
  `neighbours()` are unchanged, so lesson paths and progress keys stay the same.
- `references/manifest.md`, the "Add a lesson" / "Add a topic" procedures and the curriculum-indexer skill
  (which prints the topic `desc` and `time`) are updated to the new fields.

### 2. Pages and URLs

All generated, all gitignored, all rebuilt on every build (cheap; also on `build -- <id>` and in watch mode).

| page | URL | file |
|---|---|---|
| Portal home | `/` | `index.html` (root; the committed hand-written file is deleted) |
| Course | `/content/<course>/` | `content/<course>/index.html` |
| Module | `/content/<course>/<module>/` | `content/<course>/<module>/index.html` |
| Progress | `/progress.html` | `progress.html` (root) |
| Review | `/review.html` | `review.html` (root; now generated from today's body, see Nav) |

Lesson pages keep `/content/<course>/<module>/<id>-<slug>.html`, so a module page sits in the same folder as
its lessons and breadcrumbs mirror the folder tree. Root `index.html`, `progress.html` and `review.html` are
added to `.gitignore`. `review.js` is kept; `runtime/index.js` is deleted (its job moves to the portal
script).

### 3. Shared chrome: nav and breadcrumbs

One `renderNav(active)` and one `renderCrumbs(trail)` in `build.mjs`, used by every portal page and by
`review.html`.

```
Tutor   [Courses]  Review · 3 due   Progress                            Theme
Courses / Data structures & algorithms in JavaScript / Foundations
```

- Items: site name (→ `/`), **Courses** (→ `/`), **Review** (→ `/review.html`, due-count slot),
  **Progress** (→ `/progress.html`), theme toggle at the right. **Concept map** stays out of the nav until
  its page exists. "Ask the tutor" is not built.
- The active item is marked `aria-current="page"` and styled like the artboard's `.on`.
- The due count is the number of recall cards the learner has graded before whose due date has passed
  (`p.cards` with `due ≤ now`). Never-seen cards are not "due" in the nav. The chip is hidden at 0.
- Breadcrumbs: course page `Courses / <course>`; module page `Courses / <course> / <module>`. Home and
  Progress have none.
- Lesson pages keep `boot.js`'s topbar this card (the lesson card replaces it). `review.html` gets the new
  nav in place of its old topbar; its body and `review.js` are otherwise unchanged.

### 4. Page content

Each element marked *(slot)* is filled by the portal script from progress; everything else is static HTML.

**Home (P1)**
- **Continue card** *(slot)*: the lesson to continue. Rule: the most recently active lesson that isn't
  complete (activity = latest of `lessons[id].opened` and its blocks' `lastSeen`); if none, the first
  incomplete lesson in manifest order; if all are complete, the card says so and links to Review. Shows the
  lesson title, course · module, a bar of exercises passed, and "Continue lesson" + "Course page". Before
  any progress exists it reads "Start with <first lesson>". (No "block N of M": nothing records reading
  position.)
- **Due today card** *(slot)*: "N cards due" with a per-course split as chips and "Start review"; when 0,
  "Nothing due" plus the count of new cards not yet seen. No minutes estimate.
- **Courses**: one card per course: mark, title, pitch, chips (level, "N lessons · about H h", runs),
  progress bar *(slot)*, "x of N lessons done" *(slot)*, button Start / Continue *(slot)*. The heading's
  side text states the real count ("1 course").
- Search, the old hero and the J/K hint go. Prerequisites move to the course page.

**Course (P2)**
- Header: chips (level, lessons · time, runs, status *(slot)*), title, pitch, primary button
  "Continue: <lesson>" / "Start" *(slot)*. The "on the concept map" button is left out.
- "You will be able to" (outcomes) and "Before you start" (prerequisites + bridge line).
- **Modules**: a card per module: "1 · Foundations", status chip *(slot)*, "Open module", and one row
  per lesson: status chip *(slot)*, title, "35 min · 10 exercises" (exercise count from the build).
- Side: **Your progress** *(slot)*: bar, lessons done x of N, exercises passed x of N, cards due; link to
  Progress. The course-project card is left out.

**Module (P3)**
- Breadcrumb, "Module 1 of 1", title, intro, bar + "x of N lessons · x of N exercises · about 1 h" *(slot
  for the learner's parts)*.
- A card per lesson: status chip *(slot)*, "1 · Big-O by counting operations", meta
  "35 min · 19 blocks · 10 exercises · 8 recall cards" (from the build), the lesson's `goals` from its
  frontmatter as a list, and a button Start / Continue / Reread *(slot)* with "x of N exercises passed".
  The lesson to continue gets the accent border.
- No module-check card. "Back to the course" button.

**Progress (P7)**
- **Per course** *(slot)*: one row per course: title (→ course page), bar of lessons done, meta
  "x of N lessons · x of N exercises". Labelled as lesson/exercise progress, not "mastery".
- **Recent exercises** *(slot)*: up to 10 exercise blocks from `p.blocks`, newest `lastSeen` first: chip
  "✓ Passed" or "✗ N tries", "<lesson title> · <kind>" with the block id (e.g. `d1b-09 · fix`), relative
  date, and a "Retry" link to `<lesson path>#<block id>` for unpassed ones. Playgrounds (also stored in
  `p.blocks`) are excluded. Empty state: "No exercises yet."
- Side: **Review** *(slot)*: cards in rotation (`p.cards` count), due now, share whose last answer was Good,
  "Start review". **Your data**: the explanation of `progress.json` and the tutor, then Export, Import,
  Reset (moved from home, same behaviour and confirm prompt). Streak and "last export" are left out.

### 5. Build-time lesson facts

To make totals right before a lesson is opened (today `lessonStatus` only knows a lesson's exercise count
after the learner opened it), the build parses every lesson source on every run (also when only some ids
are rendered) and collects per lesson: block count, exercise block ids and kinds, recall card count, and
frontmatter `goals`. Static numbers go into the HTML. Each portal page carries one
`<script type="application/json" id="portal-data">` with only what its slots need (lesson ids → path,
title, course, module, exercise block ids and kinds, card count). The v3 store shape doesn't change.

**Status rules** (one implementation in `progress.js`, used by the portal and by `boot.js` alike, so the
lesson page and the portal never disagree):
- *Passed exercises* count only exercise block ids. Today `lessonStatus` counts every passed block with the
  lesson's prefix, so finished steppers and run playgrounds inflate the count (the lesson page can show more
  passed than exist). `lessonStatus(p, id, exerciseIds)` takes the lesson's exercise ids: the portal passes
  them from `portal-data`, `boot.js` from the DOM (`section.block[data-block="exercise"]`).
- *Done*: every exercise passed; for a lesson with no exercises, the read tick. *Read*: tick set, not done.
  *Started*: opened or any block recorded. Otherwise *not started*.
- This is a small, deliberate change to the lesson page's existing "x/y exercises passed" text (a bug fix),
  not a lesson-page redesign.

### 6. Portal runtime

One module, `assets/runtime/portal.js`, is the only script on portal pages (`review.html` keeps
`review.js`, which imports the nav-slot filler). It applies the theme, reads progress once, and fills
slots by `data-slot` name. All arithmetic lives in pure functions (new `assets/runtime/stats.js`:
`lessonState`, `courseStats`, `continueTarget`, `dueCards`, `recentExercises`) so vitest can test them in
node. Export/Import/Reset move here from `index.js` unchanged.

### 7. Tokens and themes

- `assets/styles.css` gets one token set taken from the artboard's `theme.css` (`.np` light, `.np.dark`
  dark): background, card, sunk, ink, dim, line, accent, accent-soft, on-accent, warn (orange), ok, bad,
  each with a soft variant, and code background/foreground. Names lose the `n-` prefix (`--ink`, `--dim`, …).
- **Light and dark both first-class.** The light values sit on `:root`. The dark values apply under
  `@media (prefers-color-scheme: dark)` when no choice was made (`:root:not([data-theme="light"])`) and
  under `:root[data-theme="dark"]`. With no saved choice the site follows the system; the toggle saves
  light or dark (`curriculum-theme`, as today). `applyTheme()` stops forcing dark. This also changes lesson
  pages, which today default to dark.
- **Old names alias the new tokens** in one block (`--fg: var(--ink)`, `--fg-faint: var(--dim)`, …), so
  lesson and widget CSS keeps working without a rewrite on this card. `--fg-faint` becomes the same as
  `--dim` (artboard dim: about 6.4:1 on light, 8:1 on dark), which fixes the ~3.9:1 faint text.
- **Literal colours** in `styles.css` (about 60) are replaced with tokens or token-derived values where they
  are theme-dependent (for example the light-theme topbar `rgba`, the stepper highlight). Code blocks stay
  dark in both themes, as on the artboard (`--code-bg`).
- **Fonts:** Inter and JetBrains Mono, self-hosted as woff2 under `assets/vendor/fonts/` (SIL OFL), fetched
  by `scripts/vendor.mjs` like the other vendored files, with system-font fallbacks. No Google Fonts
  request at runtime.
- A vitest test computes WCAG contrast for every text-on-background token pair in both themes and fails
  under 4.5:1 (3:1 for large text and UI borders where those pairs are named as such).

### 8. Gates

- **`validate.mjs`**
  - Manifest: `title` set; per course `pitch`, `level` ∈ {beginner, intermediate, advanced}, non-empty
    `outcomes` and `prerequisites`; per module `intro`; per lesson `minutes` a positive integer. Slugs
    don't collide with generated root files.
  - Disk: every course and module has its `index.html`; root `index.html` and `progress.html` exist; the
    "file on disk not in manifest" rule allows those generated `index.html` files.
  - Portal page contract: nav with the expected items and exactly one `aria-current`; breadcrumbs on course
    and module pages with working links; course page links every module and lesson; module page links every
    lesson; exactly one script (`/assets/runtime/portal.js`); `#portal-data` parses as JSON.
  - No literal "N / M" counter text in generated HTML outside slots (guards the "0 / 53" class of bug).
- **Running smoke on this server:** Google Chrome isn't installed on the dev server (`/usr/bin/google-chrome`
  is missing; see `docs/agents/test-engineer/notes/smoke-needs-chrome.md` on main). `smoke.mjs` launches
  `executablePath: process.env.CHROME` when `CHROME` is set, else `channel: "chrome"` as today. Playwright's
  cached Chromium works: `CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run check`.
  CLAUDE.md's Running section gets that line.
- **`smoke.mjs`**: replaces today's index check. Loads `/`, every course and module page, `/progress.html`
  and `/review.html`, each in both themes, with no console errors and no unfilled slot. Runs once with
  empty progress and once with a seeded fixture (one lesson complete, one exercise failed twice, two cards
  due), and checks: the continue card points at the expected lesson, the course reads "1 of 2 lessons", the
  nav shows "2 due", the recent list has the failed exercise first with "Retry". Clicks Export (download
  happens), Import (fixture file round-trips) and Reset (accepts the confirm; progress empties).
- **vitest**: `stats.js` functions, the new manifest helpers, nav/crumb/page renderers in `build.mjs`
  (string output for a two-course fixture manifest, so multi-course is tested without shipping a second
  course), and the contrast test.
- Done = `npm test` and `npm run check` clean.

### 9. Docs to update

`site-contract` skill (pages, URLs, runtime map, gates), `references/manifest.md`, the curriculum-indexer
skill's use of `desc`/`time`, `README.md` if it describes the old index, and the CLAUDE.md "Load-bearing
files" table rows for `index.html`/`runtime/` (rows only; the scope text belongs to card #1).

## Left to the builder

- Exact HTML/CSS of components (cards, chips, rows, bars), within the artboard's look and the token set.
- How slots are named and how `portal-data` is shaped, within section 5's "only what the page needs".
- Relative-date wording, the empty states' exact copy, and the course "mark" fallback when none is set.
- Order of work and commits.

## Calls I made (not discussed; Pouyan to check)

1. Keep `topics`/`sections` as manifest keys; call them course/module only in UI and docs.
2. Module pages at `/content/<course>/<module>/`, progress at `/progress.html` (because `progress/` is the
   export folder).
3. `review.html` becomes generated so it can share the nav; its body is unchanged.
4. Nav due count counts only cards seen before; new cards show on the home due card.
5. Theme follows the system until toggled (today it starts dark).
6. Old CSS variable names alias the new tokens instead of a full stylesheet rewrite.
7. Self-hosted Inter and JetBrains Mono.
8. Search on home is dropped.
9. Lesson goals from frontmatter shown on the module page.
10. Minutes 35/25 for d1a/d1b as starting estimates.
11. "Passed exercises" counts exercise blocks only, everywhere, including the lesson page's existing counter.
