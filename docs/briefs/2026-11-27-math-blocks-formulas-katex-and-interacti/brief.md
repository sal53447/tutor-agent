summary: Formulas go in as KaTeX rendered at build time, written `$…$` / `$$…$$` in any prose (no new block, no JS in the page). Plots get a new `::: plot` block with a library-neutral JSON spec, drawn with plain SVG and no plotting library. JSXGraph is the upgrade path if we need draggable or zoomable plots. Proven end to end in a lab clone; `npm run check` is clean there.

# Math blocks: formulas (KaTeX) and interactive plots (#3)

> **Decision, Pouyan, 2026-11-27 (overrides the plot recommendation below):** plots use **JSXGraph from the start**, not plain SVG. Keep the library-neutral `::: plot` spec; the renderer is JSXGraph, pinned and vendored like katex, loaded only on pages with a plot. Theme it with the existing CSS tokens (JSXGraph dark-mode notes in [frontend.md](frontend.md)). The three build fixes below still apply (for JSXGraph, fix 1 means checking label size at 390 px). #12 is merged: use its token names, and its `CHROME` fallback for smoke.

Advisor files: [frontend.md](frontend.md) (frontend, PoC in `~/lab/tutor-agent/3/clone`, diff at `~/lab/tutor-agent/3/poc-all.diff`)

## The answer

**1. Formulas: KaTeX at build time, inside normal prose.** ([frontend.md, Part 1](frontend.md#part-1-math-katex))
- Authors write `$\hat y = mx + b$` inline and `$$ … $$` on their own lines for display math, the same as Jupyter.
- It works wherever Markdown already works: concept, bridge, review, recall, exercise hints and options. No new block type.
- A TeX typo fails the build with the file, line and block id.
- Page cost: no JS, 3.5 KB of CSS (gzip) plus the fonts the page uses (52 KB on the PoC page). Loaded only on pages that have math; other pages are byte-identical to today.
- Light and dark work by themselves.

**2. Plots: a new `::: plot` block, drawn with plain SVG.** ([frontend.md, Part 2](frontend.md#part-2-plot))
- The author writes about 9 lines of JSON: axis ranges, points, sliders (`params`), the functions to draw, and readouts. Functions and readouts are short JS expressions, which authors already write.
- The regression example (slope and intercept sliders, residual lines, live MSE) works on desktop and phone, light and dark, and passes the real-browser smoke.
- Why no library: for this kind of plot the libraries only draw axes, a line and dots. Plain SVG is 0 KB, the fastest (1 ms mount vs 22–112 ms), and themed by the existing CSS tokens alone. It matches how `diagram.js` already draws.

| | plain SVG | function-plot | JSXGraph | Plotly |
|---|---|---|---|---|
| added to the page (gzip) | 0 KB | 66 KB | 252 KB | 1,387 KB |
| dark mode | CSS only | 8 overrides | clean | not built |
| verdict | **ship** | skip | later, if needed | out |

Source: [frontend.md, numbers table](frontend.md#numbers-same-example-same-page-chromium-159-headless-1100900-4-runs).

## Trade-offs

- **Plain SVG vs JSXGraph is the one real choice.** SVG covers sliders + curves + points. It does not cover dragging points on the chart, zoom/pan or geometry constructions. Because the spec is library-neutral, adding JSXGraph later is a renderer swap, not a rewrite of lessons. If you expect draggable plots soon (for example "drag a point and watch the line refit"), the advisor says start with JSXGraph now. My recommendation: start with SVG; nothing on the board asks for dragging yet.
- **A plot spec is code.** Function and readout strings run through `new Function`. Fine for content written in this repo; content-format must say so.
- **New thing for you to know:** KaTeX syntax is the LaTeX math you know from Jupyter, so nothing new there. The plot spec is our own format, documented in content-format, about 6 keys.

## What the build must include

The full file list is in [frontend.md, "What must change"](frontend.md#what-must-change-all-additive-12s-work-on-the-page-head-and-chrome-is-not-touched). All additive: `build.mjs` (+50 lines), `vendor.mjs`, `package.json` (katex as a pinned devDependency), a new `widgets/plot.js`, `boot.js`, `styles.css`, `validate.mjs`, `smoke.mjs`, parser tests, and the content-format and widgets docs.

Fix these in the build, not later ([frontend.md, open risks](frontend.md#open-risks-and-things-to-fix-in-the-real-build)):
1. Tick labels shrink to about 6 px on a phone: size the SVG to its container.
2. A readout that names an unknown variable only fails in the browser: have build.mjs evaluate every `fn` and `expr` once and fail on a throw or a non-number.
3. Write the parser tests the PoC skipped (inline `$`, "costs $5 and $10" stays text, display block, bad TeX, bad plot expression).

## Still open

- **No Google Chrome on this server**, so `npm run smoke` and `npm run check` fail today for every lesson, not only this card. The PoC ran with a `CHROME=<path>` override against Playwright's Chromium. This needs its own card (install Chrome with sudo, or adopt the override); handed to the personal PM. The build of #3 needs it settled, or must use the override.
- **#12 (portal shell, in Implementation) may rename CSS tokens.** The plot CSS uses 8 of them (`--accent --border --fg --fg-dim --fg-faint --warn-fg --bg-alt --font-mono`). Build #3 after #12, or rebase onto its token names.
- **Math in stepper notes and diagram labels** is not covered (those are JSON/HTML strings). Add only when an author asks.
- **Decision for Pouyan:** plain SVG now (recommended), or JSXGraph from the start.
