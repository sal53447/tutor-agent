summary: Card #3 design: KaTeX formulas rendered at build time from `$…$` / `$$…$$` in any prose, a new library-neutral `::: plot` block drawn by a vendored JSXGraph loaded only on plot pages, proven by a regression-line test page that lives outside the manifest.

# Math and plot blocks: KaTeX formulas and JSXGraph plots (card #3)

Status: for Pouyan's review · 2026-11-27 · branch `math-blocks-formulas-katex-and-i`
Inputs: [brief](../../briefs/2026-11-27-math-blocks-formulas-katex-and-interacti/brief.md) · [frontend.md](../../briefs/2026-11-27-math-blocks-formulas-katex-and-interacti/frontend.md) · lab PoC `~/lab/tutor-agent/3/clone` (diff `~/lab/tutor-agent/3/poc-all.diff`)

## Intent

Lessons should be able to show **formulas** and **interactive plots**, so future material (complexity maths now, statistics/ML later) can say things like "move the slope until the MSE stops falling" instead of describing it. No current lesson needs either yet, so this card adds the vocabulary and proves it end to end on one test page; it adds no lesson to the course.

## Decisions already made

| decision | by | source |
|---|---|---|
| Formulas are KaTeX, rendered at build time, written `$…$` / `$$…$$` in any prose; no new block type, no KaTeX JS in the page | brief (frontend advisor) | brief §1 |
| Plots are a new `::: plot` block with a library-neutral JSON spec | brief | brief §2 |
| The plot renderer is **JSXGraph from the start**, pinned and vendored like the other vendored libraries, loaded only on pages with a plot | Pouyan, 2026-11-27 | brief, top |
| Theme the plot with the existing CSS tokens; use #12's token names | Pouyan | brief, top |
| The three build fixes: readable labels at 390 px, build-time evaluation of every expression, parser tests | brief | brief "What the build must include" |
| Smoke runs with #12's `CHROME=<path>` fallback (no Google Chrome on this server) | Pouyan | brief, top; CLAUDE.md |
| The regression example is a **test page outside the manifest**, not a lesson; the spec stays at the brief's keys (no draggable points, zoom or JSXGraph-only options) | Pouyan, this conversation | — |
| The test page is built by smoke from a fixture source and booted in a "fixture mode" that skips the manifest (approach A below) | Pouyan, this conversation | — |

## Goals

1. An author can write `$\hat y = mx + b$` inline and a `$$ … $$` display formula in every place that takes Markdown today (concept, bridge, review, recall cards, exercise prompts, MCQ options, hints, plot captions).
2. A TeX typo fails `npm run build` with `src/…md:LINE #NN <type>: math: <KaTeX message>`.
3. An author can write a `::: plot` block of ~10 lines of JSON (ranges, points, sliders, functions, readouts) and get a JSXGraph chart with HTML sliders and live readouts.
4. A broken `fn` or `expr` (syntax error, unknown name, non-numeric readout) fails the build, not the browser.
5. The regression example (slope and intercept sliders, residual lines, live MSE) passes the real-browser smoke at 1100 px and 390 px, in light and dark, on every `npm run smoke` / `npm run check`.

## Non-goals

- No real lesson, no manifest entry, no new course.
- No draggable points, zoom/pan, geometry constructions or any JSXGraph option in the author spec. Those come with the first lesson that needs them, as new spec keys.
- No math in stepper `note`s or diagram labels (JSON/HTML strings, not Markdown).
- No plain-SVG or function-plot renderer and no `data-lib` switch: one renderer.
- Plots record no progress (like diagrams).

## Anti-goals (a failure even if it works)

- A page without math or a plot changes by one byte or loads anything new. Today's lessons must build byte-identical.
- The author spec leaks JSXGraph (renderer option names, JS config objects). Swapping the renderer must never touch a lesson.
- The manifest, the portal pages or the progress store learn about the test page.
- A plot bug that only shows up in the browser after the build said "ok".

## Approaches considered (for the test page)

Three facts about the code decide this: `build.mjs:270` fails on any `.md` under `src/` not in the manifest, `validate.mjs:68` fails on any `.html` under `content/` not in it, and `boot.js:19` stops before mounting widgets when the page's id isn't in the manifest.

- **A. Fixture source + fixture mode in boot (picked).** Source in `tests/fixtures/pages/`, rendered by smoke with the real `renderLesson` into a gitignored folder outside `content/`; `body[data-fixture]` makes boot mount widgets without the manifest. Tests the whole path (source → build → boot → JSXGraph → smoke); ~5 lines in boot, ~15 in smoke.
- **B. Hand-written HTML page that imports `plot.js` directly.** Touches nothing, but skips the build-time checks, the KaTeX `<link>` and boot's widget loading, and drifts from what real lessons get.
- **C. A hidden course in the manifest.** Contradicts "outside the manifest"; needs a `hidden` flag in the manifest schema and filtering in every portal page.

Pouyan picked A: the only one that exercises the real path while leaving manifest and portal untouched.

## Design

### 1. Math (KaTeX at build time)

- **Where:** a `marked` extension on the shared `md` instance in `scripts/build.mjs`, so `renderMarkdown` and `inline` both get it: every Markdown surface gets math with no per-block work.
- **Inline `$…$`:** the Pandoc rule. No whitespace right after the opening `$`, none right before the closing `$`, and the closing `$` is not followed by a digit. `\$` is a literal dollar. So "costs $5 and $10" stays text. Never inside code spans or fences (marked tokenizes those first; a test proves it).
- **Display `$$…$$`:** `$$` on its own line, formula lines, `$$` on its own line (Jupyter style). Rendered as `<div class="math-display">` with `displayMode: true`; it scrolls sideways when too wide, the page never does.
- **KaTeX options:** `throwOnError: true`, `strict: "error"`, `output: "htmlAndMathml"` (MathML kept for screen readers).
- **Errors:** KaTeX's `ParseError` becomes a `SourceError` carrying the block's start line, reported as `src/…md:LINE #NN <type>: math: <message> in "<first 40 chars of the TeX>"`, exit 1 (same shape as today's source errors).
- **The stylesheet:** `renderLesson` adds `<link rel="stylesheet" href="/assets/vendor/katex/katex.min.css">` to `<head>` **only** when the lesson has math. The math extension sets a per-render flag whenever it renders a formula, so math that ends up inside a block's `<script type="application/json">` (MCQ options, hints, explain text, rendered at build time and stored as escaped strings) counts too; searching the output for `class="katex"` would miss those. *(My call, from the builder check.)* KaTeX inherits `color`, so light/dark need nothing.
- **The review page:** `review.js` copies recall-card markup from each lesson into `/review.html`, which has no KaTeX stylesheet; without it a formula would show twice (MathML + HTML), unstyled. `review.js` adds the KaTeX `<link>` to its own `<head>` once, at runtime, the first time a fetched card contains `.katex`. `review.html`'s generated bytes don't change and pages without math load nothing new. *(My call, from the builder check: Goal 1 promises math in recall cards, and that's where they're reviewed.)* No test page reaches the review page (fixtures aren't in the manifest), so this path gets an automated check only when a real lesson's card has math; smoke's review-page step checks it then (no `.katex` without the stylesheet loaded).
- **CSS:** `.math-display { overflow-x: auto; overflow-y: hidden; }` plus a small margin rule; nothing else.

### 2. The `::: plot` block (author syntax)

````markdown
::: plot #09
Move $m$ and $b$ until the MSE stops falling.
```json
{ "x": [0, 7], "y": [0, 9],
  "points": [[1, 1.8], [2, 3.1], [3, 3.9], [4, 5.2], [5, 5.8], [6, 7.1]],
  "params": { "m": { "min": -1, "max": 3, "step": 0.05, "value": 0.5 },
              "b": { "min": -2, "max": 4, "step": 0.1, "value": 0 } },
  "fns": [ { "fn": "m * x + b" } ],
  "residuals": true,
  "readouts": [ { "label": "MSE", "expr": "points.reduce((s, [x, y]) => s + (y - (m * x + b)) ** 2, 0) / points.length" } ] }
```
:::
````

- Prose before the fence is the caption (Markdown, math allowed). Exactly one `json` fence.
- Keys:

| key | required | meaning |
|---|---|---|
| `x`, `y` | yes | `[min, max]` visible ranges, `min < max` |
| `points` | one of `points`/`fns` | `[[x, y], …]` fixed data points |
| `fns` | one of `points`/`fns` | `[{ "fn": "<JS expression of x and the params>" }]` curves |
| `params` | no | `{ name: { min, max, step, value } }`: one slider each; `name` is a JS identifier, not `x` or `points`, and `min ≤ value ≤ max`, `step > 0` |
| `residuals` | no | `true` draws a dashed segment from each point to `fns[0]` |
| `readouts` | no | `[{ "label", "expr": "<JS expression of points and the params>" }]`, shown as numbers |

- Unknown keys are a build error (keeps the spec closed and library-neutral).
- `fn` and `expr` are JS expressions, compiled with `new Function`. **A plot spec is code**, which is fine for content written in this repo; content-format says so.
- Default tag: `Explore` (new entry in `DEFAULT_TAGS`).

### 3. Build-time checks for plot (`build.mjs`, fix 2 from the brief)

`case "plot"` in `renderBlock`:
1. Parse the JSON; check the key table above (types, ranges, identifiers, one of `points`/`fns`).
2. Compile each `fn` as `new Function("x", ...paramNames, "return (" + fn + ")")` and each `expr` as `new Function("points", ...paramNames, …)`. A syntax error fails with the block line.
3. **Evaluate** with the initial param values: each `fn` at 9 evenly spaced `x` across the range; each `expr` once. A throw (e.g. `ReferenceError` for a typo) fails the build. A readout that is not a finite number fails. A `fn` that is non-finite at **every** sample fails (non-finite at some `x`, like `1/x` at 0, is allowed).
4. Emit `<section class="block" data-block="plot" id="…">` with the caption and the spec in a `<script type="application/json">` (same pattern the other JSON-driven blocks use).

### 4. The runtime widget (`assets/runtime/widgets/plot.js`, new)

- `mount(block)` reads the spec, compiles `fns`/`readouts` once, and builds:
  - the caption (already in the HTML),
  - a board container `div.plot-board` (`role="img"`, `aria-label` from the caption text) with CSS `aspect-ratio: 16 / 10; width: 100%; max-width: 640px`,
  - below it, one `<label>` + `<input type="range">` + value per param, and one `<output aria-live="polite">` per readout. Sliders and readouts are plain HTML outside the board, so they are the same whatever draws the board.
- **Loading JSXGraph:** `await import("/assets/vendor/jsxgraph.js")` inside `mount`, so only pages with a plot fetch it. boot already imports widget modules only for block types present on the page.
- **Board:** `JXG.JSXGraph.initBoard` with axes on, navigation, copyright, zoom and pan off, `keepAspectRatio: false`, and the bounding box padded ~7% on the low side so tick labels aren't clipped (PoC finding). Residual segments, then `functiongraph`s, then fixed points, all `highlight: false`, no infobox.
- **Slider input** → update param value → `board.update()` → recompute readouts (3 significant decimals, `toFixed` trimmed).
- **Theme**: colours as `var(--token)` strings, which JSXGraph passes to SVG and which follow a live theme toggle (PoC-verified):

| element | token |
|---|---|
| function line | `--acc` |
| data points | `--org` |
| residuals | `--dim` (dashed) |
| grid, ticks | `--line` |
| axes | `--dim` |
| tick labels | `--dim`, font `--mono` via CSS on `.plot-board .JXGtext` |
| board background, border | `--card`, `--line` |

- **Phone labels (fix 1):** JSXGraph draws text at a fixed px size inside a board that resizes with its container (its own ResizeObserver), so labels don't shrink the way the SVG viewBox did. Smoke checks it (below). Tick density is lowered when the board is narrower than ~420 px so labels don't collide; the exact rule is the builder's call.
- Errors in `mount` fall through to boot's existing `.widget-error` path.

### 5. Vendoring and dependencies

- `package.json` devDependencies, pinned exactly like the rest: `katex` (latest 0.16.x) and `jsxgraph` (latest 1.x; the PoC measured 1.14.3). Re-run the dark/light check on the pinned JSXGraph version.
- `scripts/vendor.mjs`:
  - copy `katex/dist/katex.min.css` and `katex/dist/fonts/*.woff2` to `assets/vendor/katex/` (woff2 only; browsers take the first `src`), plus `LICENSE` → `assets/vendor/katex/LICENSE-katex.txt`;
  - esbuild `export { default } from "jsxgraph"` → `assets/vendor/jsxgraph.js` (~252 KB gzip, ~960 KB raw, committed like the other vendor files), plus its licence;
  - add both to `VERSIONS.json`.
- KaTeX JS is a build-time dependency only; it never reaches the browser.

### 6. The test page (approach A)

- **Source:** `tests/fixtures/pages/fx1-math-plot.md`, normal lesson format, id `fx1` (block ids `fx1-NN`; the `fx` prefix never collides with a course id). Content: a concept with inline and display math, an MCQ whose option and hint contain math, a recall card with math, and the regression `::: plot` above.
- **Rendering:** a small exported `buildFixtures()` in `scripts/build.mjs` renders every `tests/fixtures/pages/*.md` with the same `renderLesson`, given a fixture lesson object (`{ id, title, src, topic: { title: "Fixtures" }, fixture: true }`), into `fixtures-out/<id>.html` (gitignored; not under `content/`, and not a dot-folder because the dev server refuses those). `renderLesson` adds `data-fixture` to `<body>` when `lesson.fixture` is set. `npm run build` does **not** build fixtures; `smoke.mjs` calls `buildFixtures()` first. Errors use the same `SourceError` reporting.
- **Fixture mode in `boot.js`:** when `body.dataset.fixture` is present, skip the manifest lookup, topbar, breadcrumbs, prev/next, mark-read and all progress calls; apply the theme, mount widgets, run Prism and copy buttons as usual. Real lesson pages behave exactly as today.
- **Looking at it by hand:** `npm run dev`, then `node -e 'import("./scripts/build.mjs").then(m => m.buildFixtures())'` (or a `fixtures` npm script, builder's call), then open `/fixtures-out/fx1.html`.

### 7. Smoke (`scripts/smoke.mjs`)

Runs on every smoke run, after the portal checks, whatever lessons are named:
1. `buildFixtures()`, then for each fixture page at 1100 px: no `.widget-error`, no `pageerror`.
2. **Math:** at least one `.katex` and one `.math-display .katex`; the KaTeX stylesheet loaded (computed `font-family` of `.katex` includes `KaTeX_Main`).
3. **Plot:** wait for `.plot-board svg`; for each slider press ArrowRight twice; each readout must be a finite number and must change.
4. **Theme:** with `data-theme="light"` then `"dark"`, the function line's computed `stroke` equals the computed `--acc` for that theme (after JSXGraph's 100 ms colour transition).
5. **Phone:** at 390 px, no horizontal page scroll and the computed `font-size` of tick labels ≥ 11 px.

Lessons in the manifest: a plot block in a real lesson gets steps 3 and the widget-error check through the same helper (so the first real plot is covered without more smoke work).

### 8. Other gates

- `assets/runtime/review.js`: the runtime KaTeX `<link>` (§1).
- `scripts/validate.mjs`: `plot` in `BLOCK_TYPES`; a plot counts as a visual (the "no visual" rule accepts stepper, diagram or plot); a page with math (`.katex` in the DOM, or `katex` inside a block's JSON script) must have the KaTeX `<link>`, and a page without math must not. Spec checks live in the build (step 3), not here, so they're tested on the fixture. validate does not run on the fixture page (it is not in the manifest); the same link rule is covered there by vitest and by smoke step 2. *(My call: no fixture entry point in validate.)*
- `boot.js`: `"plot"` added to `WIDGETS`.
- `tests/build.test.mjs` (vitest, fix 3): inline math renders; `"costs $5 and $10"` stays text; `\$` stays a dollar; `` `$x$` `` in a code span stays literal; display block renders `.math-display`; bad TeX reports the right line and block; a page without math has no KaTeX link and today's fixture `SRC` renders byte-identical; a page whose only math is in an MCQ option gets the link; plot with unknown key, bad range, syntax error, unknown name in a readout, non-numeric readout each fail with the block line; the regression spec renders.
- `npm run check` stays the definition of done: build, validate, snippets, smoke (with `CHROME=~/.cache/ms-playwright/chromium-*/chrome-linux64/chrome` here).

### 9. Docs

- `.claude/skills/content-format/SKILL.md`: a "Math" subsection under "Markdown inside blocks" (inline/display rules, the `$5` rule, where it doesn't work) and a `plot` block section (the example, the key table, "a plot spec is code").
- `.claude/skills/site-contract/SKILL.md` (and its widgets reference): the plot widget, the vendored libraries, the KaTeX `<link>` rule, fixture pages and fixture mode.
- `CLAUDE.md`: `plot` in the block list and in the widgets row of "Load-bearing files"; one line on `tests/fixtures/pages/` in "Running".

## Constraints

- All changes are additive; #12's head, chrome and tokens are reused, not changed (except boot's fixture branch).
- Cost discipline from CLAUDE.md: no content agents are needed; this is site-builder work.
- No other build runs on this repo at the same time.

## Left to the builder

- Exact KaTeX and JSXGraph versions (latest stable at build time, pinned exactly).
- The tick-density rule for narrow boards, padding percentages, readout number formatting details.
- Whether to add an npm script for building fixtures by hand.
- Internal structure of `plot.js` and of the marked extension.
