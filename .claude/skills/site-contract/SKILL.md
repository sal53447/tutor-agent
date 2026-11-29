---
name: site-contract
description: The site side of this curriculum — how lesson sources (src/**/*.md) become pages: scripts/build.mjs (renderer), the rendered page contract, the browser runtime and widgets (assets/runtime/), the manifest, and the three gates (validate, snippets, smoke). Load this BEFORE changing build.mjs, any runtime/widget/CSS file, the validator, the manifest structure, or when adding a new block type or stepper kind ("we need a tree visual", "add a graph stepper", "support Python execution"). Content creators don't need it; they use content-format.
---

# Site contract

```
src/<topic>/<section>/<id>-<slug>.md     content creators write this   (spec: content-format skill)
        │  scripts/build.mjs             the only writer of lesson HTML (deterministic, no agent)
        ▼
content/<topic>/<section>/<id>-<slug>.html   generated + gitignored; the page contract below
        │  assets/runtime/boot.js + widgets/*  mount one widget per interactive block
        ▼
browser                                   checked by validate.mjs · run-snippets.mjs · smoke.mjs

assets/manifest.js + lesson facts ──► scripts/portal.mjs (called by build.mjs)
        ▼
index.html · progress.html · review.html · content/<topic>/index.html · content/<topic>/<section>/index.html
        │  assets/runtime/portal.js fills the slots from progress (stats.js does the maths)
        ▼
browser
```

Site builders own everything below the `.md` line. You change the **vocabulary**, never a single lesson's content. Vocabulary is added for a course that is on the board, never speculatively for a future subject. Every vocabulary change ships as one unit:

1. `scripts/build.mjs`: parse it from the source.
2. Runtime: the renderer or widget in `assets/runtime/widgets/`, plus styles in `assets/styles.css` (theme tokens only, both themes).
3. `scripts/validate.mjs`: a rule for the new spec shape.
4. A test: `tests/build.test.mjs` for parsing, plus a renderer test when the logic is non-trivial.
5. Docs: the `content-format` skill (what authors write) and `references/widgets.md` (JSON/state shape).
6. Proof: `npm test`, then `npm run check` on a lesson that uses it.

If any step is missing, authors either can't use the change or will misuse it.

## Rendered page contract (what build.mjs emits, what validate.mjs checks)

```html
<body data-lesson="d1b" data-level="interactive">
<nav class="site-nav">…</nav>                      <!-- exactly one; aria-current only on Courses -->
<div class="lesson-bar"><nav class="crumbs">…</nav> bar-prev · [data-part="pos"] "M blocks" · bar-next · .p-bar</div>
<div class="lesson-layout">
<nav class="lesson-outline"><details><summary>In this lesson (M)</summary><ol><li data-block-id><a href="#d1b-NN">…</a><span class="mark"></span></li>…</ol></details></nav>
<article class="lesson">
<header><div class="lesson-meta">…</div><h1>…</h1><ul class="lesson-goals"><li>…</li></ul><label class="read-tick">…</label><div class="resume" hidden></div></header>
<section class="block" data-block="concept|bridge|diagram|stepper|plot|playground|exercise|review|recall" id="d1b-NN" [data-kind] [data-lang] [data-mode]>
  <div class="block-label"><span class="block-label-text">Block N · name</span><span class="block-chips"></span></div>  <!-- every block except concept -->
  …</section>
</article>
</div>
<nav class="lesson-pager"><a class="pager-prev">…</a><a class="pager-next">…</a></nav>
<script type="application/json" id="lesson-data">{ lessons: { id: { cardKeys } }, outline: […] }</script>
<script type="module" src="/assets/runtime/boot.js"></script>
```

- `build.mjs` renders the frame: site nav, lesson bar (crumbs, block position, progress bar), outline, goals header, block label rows, pager and `#lesson-data`. `validate.mjs` enforces it: one `nav.site-nav` with `aria-current` on Courses; `nav.crumbs` linking the course and module URLs; `[data-part="pos"]` equal to `M blocks` (`1 block` when M is 1); `nav.lesson-outline` with M links equal to `#` + the block ids in order; `ul.lesson-goals` item count equal to the frontmatter `goals`; `a.pager-prev`/`a.pager-next` equal to `neighbours()` paths (or the module URL at an end); `#lesson-data` valid JSON; a `div.block-label` first in every non-concept block; no `border-left` stripe with a pixel width in `assets/styles.css`. The legacy chrome (`topbar`, `lesson-footer`, `lesson-id`, `mark-done`) stays banned. Fixture pages (`body[data-fixture]`) are built outside `content/` and are not validated; they have the bar and outline but no nav or pager.
- `boot.js` highlights code and mounts widgets; `lesson-nav.js` drives the frame (see Runtime map). Pages hold exactly one script.
- Interactive payloads are `<script type="application/json">` inside the block. Shapes are in `references/widgets.md`.
- Code goes in `<pre><code class="language-…">` with `< > &` escaped. Callouts are `<div class="callout py|warn|good|bad|review"><div class="tag">…</div>…</div>`.
- KaTeX: pages with math link `/assets/vendor/katex/katex.min.css`; `review.js` adds that link at runtime when a collected card has math.
- Block ids are `<lessonId>-NN`, taken from the source's `#NN`. Progress (`progress.js`) and recall card keys (`<blockId>#<index>`) hang off them.

## Runtime map

| file | role |
|---|---|
| `runtime/boot.js` | page entry: Prism, widget per block; calls `mountLessonNav` (builds no chrome) |
| `runtime/lesson-nav.js` | current block, outline marks, resume offer, block keys; saves the latest block via `progress.js` `setPosition` into optional `lessons[id].at` (trailing write, flushed on pagehide/hidden). Reads the outline from `#lesson-data` |
| `runtime/widgets/stepper/` | `index.js` (`mount()`, controls, keys, `RENDERERS`; the only file `boot.js` imports), `svg.js` (`s`, `text`, `box`), one renderer per kind: `queue.js`, `chain.js`, `timeline.js`, `array.js` (unchanged, no carry-over), `tree.js` (pure `layoutTree`/`stripLayout` + `renderTree`), `graph.js` (pure `layoutGraph`/`clipToRim` + `renderGraph`: structure from `spec.graph`, viewBox cropped to the rows in use, one arrowhead marker per edge state with ids `arrow-<blockId>-<state>`), `grid.js` (pure `layoutGrid` + `renderGrid`: 42 px cells, head bands and pointer bands (the row-pointer band sized from the longest joined label) sized over all steps so the drawing never changes size, the `mark` hatch pattern `hatch-<blockId>` and the `deps` arrowhead `dep-<blockId>`, labels drawn above the `path` line; 7×7 with heads and both pointer bands is 354 px wide, which fits the 358 px stage at 390 px), and `panel.js` (side panel: `lists` as chip rows, `vars` line) for the merging kinds. `mount()` resolves all steps once and calls `render(state, prevState, { states, spec, i, id })` (`id` = the block id), so a renderer can size itself for the largest step |
| `runtime/stepper-spec.js` | pure, no DOM, shared by build, validate, vitest and the widget: `STEPPER_KINDS`, `STATE_KEYS`, `MERGING` (`tree`, `graph`, `grid`), `resolveSteps` (carry-over: plain objects merge, arrays/scalars replace, `null` removes; `mark`/`active`/`deps` last one step), `stepperErrors` (per-kind checks `treeStateErrors`, `graphStateErrors` and `gridStateErrors`, spec-level `graphSpecErrors` reported at step 0, `edgeKey` for `"v-u"` aliases, unknown state keys, the no-visible-change warning). Build fails on the first error with the block's source line, naming the step (`step N:`) or `spec:` in the message, and a malformed spec (non-array `steps`, a null step or node, …) is a clean error, never a TypeError; validate reports errors and warnings on lesson pages |
| `runtime/widgets/diagram.js` | JSON nodes/edges → SVG, `layoutRows` |
| `runtime/widgets/plot.js` | `plot` block: JSXGraph board, params, readouts (spec in `runtime/plot-spec.js`; details in `references/widgets.md`) |
| `runtime/widgets/playground.js`, `exercise.js`, `output.js`, `recall.js` | interactive blocks |
| `runtime/sandbox.js` + `harness.js` | execution: module Worker (js/ts), sandboxed iframe (jsx/tsx), Worker + `sim-express.js`. `harness.js` is shared with the node runner |
| `runtime/progress.js` | localStorage `curriculum-progress-v3`, export/import JSON, `lessonStatus` |
| `runtime/portal.js`, `runtime/stats.js` | portal pages: fills slots from progress; pure progress maths (no DOM) |
| `review.html`/`runtime/review.js` | spaced review (page generated by `portal.mjs`; nav filled by `portal.js`'s `fillNav`) |
| `assets/vendor/jsxgraph.js` | JSXGraph, loaded by dynamic import only on pages with a plot |
| `assets/vendor/` | esbuild output of `scripts/vendor.mjs` (Prism incl. python, sucrase, React 19); committed |

Execution today covers JS/TS in a Worker, JSX/TSX in an iframe, and Express via the shim. Running Python would mean a new mode (Pyodide). That is a deliberate decision for the user to make, not a quiet addition.

## Portal pages

`scripts/portal.mjs` generates every page that isn't a lesson. All are gitignored, written by `npm run build`:

| URL | page |
|---|---|
| `/` (`index.html`) | home: Continue card, due-review card, one card per course |
| `/content/<topic>/` | course page: outcomes, prerequisites, modules and lessons |
| `/content/<topic>/<section>/` | module page: one card per lesson |
| `/progress.html` | per-course progress, recent exercises, review health, export/import/reset |
| `/review.html` | spaced review (body unchanged; script `review.js`) |

In the UI a topic is a **course** and a section a **module**; the manifest keys stay `topics` and `sections`.

**Static vs slots.** Everything known at build time (manifest data, lesson facts such as block, exercise and recall-card counts read from the sources) is static HTML, and static content is the empty-progress state. Learner-specific parts are slots that `portal.js` fills:

- `data-slot="<name>"` marks the unit; the runtime sets `data-filled` on it. A slot with no progress keeps its fallback.
- `data-part="<name>"` marks an element inside a slot to update (bar, text, status chip, link).
- Scope attributes: `data-course="<slug>"`, `data-module="<course>/<module>"`, `data-lesson="<id>"`.
- Nav slots on every page: `nav-due` (due-card chip in the Review link, hidden at 0) and `theme` (the theme toggle).
- Page slots: home `continue`, `due`, `course-progress`; course `course-status`, `course-cta`, `module-status`, `lesson-status`, `course-stats`; module `module-progress`, `lesson-card`; progress `course-row`, `recent`, `review-health`. The full list with parts is in `scripts/portal.mjs`.
- Progress controls are plain ids, not slots: `#export-progress`, `#import-button`, `#import-progress`, `#reset-progress`.
- Every page has `<body data-page>`, `nav.site-nav` (one `aria-current="page"`), `main.p-page`, a `#portal-data` JSON script (lessons, exercises, card counts, course and module membership) and exactly one module script: `portal.js`, or `review.js` on the review page.

**Runtime.** `portal.js` loads progress once, fills the slots, and exports `fillNav` for `review.js`. `stats.js` holds the pure functions it uses (`lessonState`, `courseStats`, `continueTarget`, `dueCards`, `recentExercises`, `reviewHealth`), tested in vitest.

**Status rules.** Only exercise blocks count. A lesson is `done` when all its exercises are passed; the read tick decides only lessons with no exercises. Otherwise it is `read`, `started` (opened, or any block touched) or `new`. A course or module is done when all its lessons are. `lessonStatus(p, id, exerciseIds)` in `progress.js` is the one implementation: pass the exercise block ids from `#portal-data` for an exact count.

**Adding a slot** is a vocabulary change: render it in `portal.mjs` with its static fallback, fill it in `portal.js`, extend the portal checks in `validate.mjs` and the seeded checks in `smoke.mjs`, and add the numbers to `stats.js` with a test.

## Manifest

`assets/manifest.js` → `CURRICULUM.topics[].sections[].lessons[]`. `allLessons()` gives each lesson `path` (rendered page) and `src` (source). Also `courses()` (topics as courses with summed minutes and numbered modules), `courseOf(id)`, `courseUrl`, `moduleUrl`. Schema and procedures: `references/manifest.md`.

## Fixture pages

Test pages live in `tests/fixtures/pages/*.md` (normal lesson format, id `fx1`, outside the manifest). `npm run fixtures` (`buildFixtures()` in build.mjs) renders them with the real `renderLesson` into `fixtures-out/<id>.html`: gitignored, outside `content/`, and not a dot-folder because the dev server refuses those. `npm run build` never builds them. The body carries `data-fixture`, which puts `boot.js` in fixture mode: no manifest lookup, topbar, header id line, mark-read, footer, progress calls or J/K keys; Prism, widgets, anchors and copy buttons run as usual. Smoke always visits them. Look by hand: `npm run dev`, `npm run fixtures`, open `/fixtures-out/fx1.html`. `fx2-tree.md` exercises every `kind=tree` feature; its steps are generated by `tests/fixtures/traces/tree.mjs` (run it and paste the printed fences), so fix a trace in the generator, not in the `.md`. `fx3-graph.md` does the same for `kind=graph` (`tests/fixtures/traces/graph.mjs`: BFS, Dijkstra with stale pops, Kahn ending in a cycle, an unplaced circle graph) and `fx4-grid.md` for `kind=grid` (`tests/fixtures/traces/grid.mjs`: an LCS table with deps and a traceback path, rotting oranges by wave, N-queens n = 4 with backtracking); the generators share `traces/steps.mjs` (`toSteps`, `recorder`, `fence`; `mark`, `active` and `deps` are restated per step). At 390 px smoke fails a fixture stepper whose SVG text renders under 9 px tall.

Validate section 1b checks the concept map `assets/concepts.json` with `checkConcepts()` from `scripts/lib/concepts.mjs` (pure; tested in `tests/concepts.test.mjs`). Block, exercise and card ids come from build.mjs `lessonFacts()` (block types from its `outline`), so there is still one parser. Errors: shape, ids, prerequisites and cycles, unmapped lessons, unknown blocks/checks/probes, prerequisite order, a taught concept with no check. Warnings: planned on a written lesson, a prerequisite that is only planned, an unclaimed exercise or card, a concept taught in another course's lesson. `CONCEPTS_TIMING=1` prints its cost.

## Gates

```bash
npm run build [-- <id>]     # src → content; source errors as src/…md:LINE
npm run validate            # build + page contract + portal pages + manifest↔src
npm run snippets -- <html>  # build + execute playgrounds/exercises in node (starter fails, solution passes, outputs match)
npm run smoke -- <id>       # build + real Chrome clicks every widget; always also the portal pages, both themes, seeded progress, 390px (CHROME=<path> to pick the binary)
npm run lesson -- <id>      # build + validate + snippets + smoke for one lesson, one summary line each
npm run check               # all of the above
npm test                    # vitest: build parser, progress, stats, portal, theme, harness, manifest, layout
```
