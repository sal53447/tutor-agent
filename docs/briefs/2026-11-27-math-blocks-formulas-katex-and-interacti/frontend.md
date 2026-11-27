summary: Math: KaTeX at build time, written as `$…$` / `$$…$$` in any prose (no new block type), costing 3.5 KB of CSS gzip plus fonts and no JS. Plot: a new `::: plot` block with a library-neutral JSON spec, drawn by a ~45-line plain-SVG renderer (0 KB vendored). function-plot (66 KB gzip) and JSXGraph (252 KB gzip) both work but add nothing this example needs. All three pass a real-browser smoke in the lab clone.

# Math and plot blocks: frontend answer (#3)

## The question

Can lessons get (1) formulas through KaTeX, rendered at build time, and (2) interactive plots? Compare function-plot and JSXGraph, with Plotly as a size reference, on one example: a regression line with slope and intercept sliders and a live MSE readout. For each library: vendored size, author config, light/dark theming, and whether it passes the real-Chrome smoke.

## What I did

I made a lab clone (`~/lab/tutor-agent/3/clone`) and implemented both blocks end to end: build.mjs, a runtime widget, CSS, validate, smoke and vendor. I added a PoC lesson `m0a` that renders the same plot spec three times, once per renderer (`lib=svg|fp|jxg`). `npm run check` is clean on the clone: build, validate, snippets and smoke on all 3 lessons, 16.6 s. The full diff is at `~/lab/tutor-agent/3/poc-all.diff`.

Screenshots (Chromium 159, 1100 px and 390 px, dark and light):
- Math, phone, light: https://share.tailf4707c.ts.net/2026-11-27/tutor-agent-card3/m0a-01-light-390.png
- Math, desktop, dark: https://share.tailf4707c.ts.net/2026-11-27/tutor-agent-card3/m0a-01-dark-1100.png
- Plain SVG, dark: https://share.tailf4707c.ts.net/2026-11-27/tutor-agent-card3/m0a-02-dark-1100.png
- Plain SVG, phone, light: https://share.tailf4707c.ts.net/2026-11-27/tutor-agent-card3/m0a-02-light-390.png
- function-plot, light: https://share.tailf4707c.ts.net/2026-11-27/tutor-agent-card3/m0a-03-light-1100-fixed.png
- JSXGraph, dark: https://share.tailf4707c.ts.net/2026-11-27/tutor-agent-card3/m0a-04-dark-1100-fixed.png
- JSXGraph after a live theme toggle to light: https://share.tailf4707c.ts.net/2026-11-27/tutor-agent-card3/m0a-04-after-toggle-light.png

## Part 1: math (KaTeX)

**Recommendation: render at build time, and don't add a block type.** Math is markup inside prose, like `inline code`, so it works in every place that already takes Markdown: concept, bridge, review, recall cards, MCQ options, hints and explain. It is a `marked` extension in build.mjs (~25 lines).

```markdown
A line $\hat y = mx + b$ predicts $\hat y_i$ for each point $(x_i, y_i)$.

$$
\mathrm{MSE}(m, b) = \frac{1}{n}\sum_{i=1}^{n}\bigl(y_i - (m x_i + b)\bigr)^2
$$
```

- **Inline `$…$`** follows the Pandoc rule: no space after the opening `$`, none before the closing one, and no digit right after it. So "costs $5 and $10" stays text (tested). None of today's sources has a `$` in prose.
- **Display math** is `$$` on its own lines, the same syntax as Jupyter, which Pouyan already knows.
- **Errors are build errors.** KaTeX runs with `throwOnError` and `strict`, and a typo is reported as `src/…md:LINE #01 concept: math: Unexpected end of input… in "\frac{1}{n…"`.
- **Cost in the browser:** no KaTeX JS at all (the JS is 75 KB gzip, but it is only needed at build time). The page loads `katex.min.css` (23 KB raw / 3.5 KB gzip) plus only the woff2 fonts it uses: 4 files, 52 KB, on the PoC page. The `<link>` is emitted **only on pages that contain math**. Pages without math come out byte-identical to today's (checked on d1a and d1b).
- **HTML weight:** a display formula is ~5.8 KB of HTML and an inline `(x_i, y_i)` is ~1.8 KB, with MathML included for screen readers. I recommend keeping the MathML (`output: "htmlAndMathml"`).
- **Build time:** no measurable change (3 lessons build in about 0.15 s).
- **Theme:** KaTeX inherits `color`, so it follows light and dark on its own. Long display formulas scroll sideways inside `.math-display` rather than widening the page.
- **Limit:** stepper `note`s and diagram labels are JSON/HTML strings, not Markdown, so math doesn't work there. Add it there only if an author asks for it.

## Part 2: plot

### Numbers (same example, same page, Chromium 159 headless, 1100×900, 4 runs)

| | plain SVG (no library) | function-plot 1.26 | JSXGraph 1.14 | Plotly 3 (reference) |
|---|---|---|---|---|
| vendored JS, gzip | **0 KB** (in `plot.js`, 8 KB raw for all three renderers) | 66 KB (220 KB raw) | 252 KB (957 KB raw) | 1,387 KB (4.5 MB raw) |
| renderer code in widget | 41 lines | 18 lines + 8 CSS overrides | 24 lines | not built |
| mount time | 1.2 ms | 22–48 ms | 80–112 ms | – |
| update per slider tick | 0.1–0.5 ms | 1.8–2.5 ms (full redraw) | 1.1–2.0 ms | – |
| theme via CSS tokens | yes, classes only | yes: `color: "var(--accent)"` works, but d3's default light styles need 8 CSS overrides | yes: `strokeColor: "var(--accent)"` works | – |
| follows a live theme toggle without a redraw | yes | yes | yes (after its 100 ms colour transition) | – |
| phone 390 px, no page overflow | yes | yes, but fixed px size: needs a ResizeObserver redraw | yes (aspect-ratio box) | – |
| real-browser smoke | pass | pass | pass | – |
| keyboard | native `<input type=range>` (the same for all three, outside the canvas); the canvases add no tab stops | | | |

Sizes are esbuild-minified the way `scripts/vendor.mjs` builds them, and are loaded only on pages that have a plot block. The timings are from `performance.now()` around mount and update.

### Author config

The key design decision: **the author writes one library-neutral spec**, and the sliders and readouts are plain HTML outside the chart. That is why the "config per library" question goes away. The author writes the same 9 JSON lines whatever draws it:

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

- `fns[].fn` is a JS expression of `x` and the params; `readouts[].expr` is a JS expression of `points` and the params. Authors already write JS, so this is not a new mini-language to learn.
- If authors wrote native library config instead, it would be **15 lines of JS for function-plot** (it has no sliders or readouts: you wire inputs and redraw by hand) and **10 lines of JS for JSXGraph** (it has in-board sliders and text). Both are *code*, not JSON, so it couldn't go in a JSON fence. Both files are in `~/lab/tutor-agent/3/clone/poc/native-*.js`.

### Recommendation

**Ship the plain-SVG renderer and no plot library.** For this example the libraries only draw axes, a grid, a line, dots and dashed segments. `diagram.js` already does this kind of SVG drawing in this repo, and the SVG renderer is the fastest, the smallest (0 KB) and the only one themed by CSS classes alone. That fits "plain JS, no extra dependency" for a small tool.

**Bring in JSXGraph later only if a lesson needs what SVG can't do cheaply:** draggable points (for example "drag a point and watch the regression line refit"), zoom and pan, implicit curves, or geometry constructions. It is the stronger library of the two (a real interactive-geometry engine, actively released, MIT/LGPL) and it themed cleanly with `var(--token)`. Because the spec is neutral, switching is a renderer swap behind `data-lib`, not a content change.

**Skip function-plot.** It is smaller than JSXGraph, but its d3 styles fight the dark theme (8 overrides), it needs fixed pixel sizes (a redraw on resize), and it adds nothing over plain SVG for this kind of plot.

**Plotly:** 1.4 MB gzip for a regression line, so it is out.

This is partly taste: the plain-SVG plot looks closest to the existing diagram widget. Your call is mainly whether you expect draggable or zoomable plots soon. If you do, start with JSXGraph now.

## What must change (all additive; #12's work on the page head and chrome is not touched)

| file | change | size in PoC |
|---|---|---|
| `scripts/build.mjs` | `import katex`; a `marked` extension for `$…$` / `$$…$$`; a `MathError` → `SourceError` with the block line; `plot` in `BLOCK_TYPES` and `DEFAULT_TAGS`; a `case "plot"` that checks `x`/`y`/`params` and **compiles every `fn`/`expr` with `new Function`** so syntax errors fail the build; one conditional `<link>` to katex.min.css in `<head>` | +50 lines |
| `scripts/vendor.mjs` | copy `katex.min.css` + `fonts/*.woff2` to `assets/vendor/katex/` (only woff2: browsers take the first `src`) | +8 lines |
| `package.json` | devDependency `katex` (pinned). No plot library. | |
| `assets/runtime/widgets/plot.js` | new: spec → model (compiled fns and readouts), range inputs + `<output aria-live>`, SVG renderer | ~90 lines without the fp/jxg renderers |
| `assets/runtime/boot.js` | add `"plot"` to `WIDGETS` | 1 line |
| `assets/styles.css` | `.math-display`, `.katex`, `.plot-*` using only `--accent --border --fg --fg-dim --fg-faint --warn-fg --bg-alt --font-mono` | ~20 lines |
| `scripts/validate.mjs` | `plot` in `BLOCK_TYPES`; a rule that the spec has ranges and draws something; a warning for readouts with no params; count `plot` as a visual | +10 lines |
| `scripts/smoke.mjs` | for each plot: wait for the stage, press ArrowRight twice on each slider, and fail if a readout is not a number or does not change. A negative test (a typo in a readout) is caught as `pageerror: typo is not defined`. | +17 lines |
| tests | parser tests: inline `$`, the `$5`-stays-text rule, a display block, a bad TeX error line, a plot bad-expression error | not written in PoC |
| docs | content-format: a "Math" subsection and a `plot` block section; widgets.md: the plot spec shape | |

## Open risks and things to fix in the real build

1. **There is no Google Chrome on this server.** `smoke.mjs` launches `channel: "chrome"`, and `/usr/bin/google-chrome` (named in CLAUDE.md) doesn't exist, so `npm run smoke` / `check` fails here today, for every lesson, not only mine. I ran it with a small `CHROME=<path>` override against Playwright's cached Chromium 159. That needs its own card (install Chrome with sudo, or adopt the override).
2. **SVG tick labels shrink on a phone.** The viewBox scales the 11 px labels down to about 6 px at 390 px wide ([screenshot](https://share.tailf4707c.ts.net/2026-11-27/tutor-agent-card3/m0a-02-light-390.png)). Fix it in the real build by sizing the SVG to the container width (a ResizeObserver) or by scaling the font with the viewBox.
3. **Readout expressions only fail at runtime** if they reference an unknown name; build.mjs only catches syntax errors. A cheap fix: have build.mjs evaluate each `fn` at a few `x` values and each `expr` at the initial params, and fail on a throw or a non-finite result.
4. **`new Function` on author strings** is fine for content from our own repo, but it means a plot spec is code. Say so in content-format.
5. **#12's new token set:** the plot CSS uses 8 tokens (listed above). If #12 renames them, this CSS has to follow. It doesn't depend on anything else from #12.
6. I measured the PoC on function-plot 1.25.1 and JSXGraph 1.11.1, and re-measured the sizes on the latest versions (1.26.0 / 1.14.3, in the table). If JSXGraph is chosen later, run the theming check again on the version you pin.
