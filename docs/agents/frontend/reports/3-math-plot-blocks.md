summary: Card #3 asked for KaTeX math and an interactive plot block (function-plot vs JSXGraph); found: build-time KaTeX via $…$/$$…$$ (3.5 KB CSS gzip, no JS) and a library-neutral plot spec drawn with plain SVG (0 KB) beat function-plot (66 KB) and JSXGraph (252 KB); npm run check is clean in the clone.

# #3 math-plot-blocks

## Asked
PoC two new block types in a lab clone: math (KaTeX, inline and display, at build time) and plot (function-plot vs JSXGraph, Plotly as a size reference) on a regression line with m/b sliders and a live MSE. Measure vendored size, author config, light/dark via tokens, and real-Chrome smoke. Deliver the library choice, the syntax, and what build/runtime/validate/smoke must change.

## Tried
1. Read the site-contract and content-format skills, build.mjs, boot.js, smoke.mjs, validate.mjs and styles.css (light theme = `:root[data-theme="light"]` tokens; the toggle fires no event).
2. `board lab clone 3`, installed katex, function-plot, jsxgraph and plotly.js-dist-min as devDeps, and measured esbuild-minified sizes (`poc/sizes.mjs`).
3. Math as `marked` extensions in build.mjs rather than a block type, because math is prose markup. The katex `<link>` is emitted only when a page has math. Checked that d1a/d1b come out byte-identical to main.
4. Plot: one neutral spec plus three renderers behind `data-lib` in `widgets/plot.js`. The sliders/readouts are HTML `<input type=range>` + `<output aria-live>` outside the chart, so the spec is not tied to a library.
5. Screenshots and timings in Chromium at 1100/390 px, dark/light (`poc/look.mjs`); a live theme toggle and tab order (`poc/theme.mjs`, `poc/jxgdom.mjs`).
6. Plot rules in validate and smoke; a PoC lesson `m0a`; `npm run check` clean (16.6 s). Negative test: a typo in a readout is caught by smoke as a pageerror.
7. Wrote the native function-plot/JSXGraph equivalents to count the author config (15 / 10 lines of JS, not JSON).

## Found
- **Math:** KaTeX at build time. Browser cost is katex.min.css 23 KB raw / 3.5 KB gzip plus the woff2 fonts used (4 files, 52 KB, on the PoC page); KaTeX JS (75 KB gzip) is not shipped. HTML is ~5.8 KB per display formula and ~1.8 KB per inline one, with MathML. A TeX typo is a build error at the block line. It works in concept, recall, MCQ options and explain; not in stepper notes or diagram labels (JSON).
- **Plot sizes (gzip):** SVG 0 KB · function-plot 1.26.0 66 KB · JSXGraph 1.14.3 252 KB · Plotly 3 1,387 KB.
- **Mount:** 1.2 ms / 22–48 ms / 80–112 ms. **Update per tick:** 0.1–0.5 / ~2 / ~1.5 ms.
- **Theming:** all three accept `var(--token)` and follow a live toggle without a redraw. function-plot needs ~8 CSS overrides of d3's styles; JSXGraph needs the bounding box padded or its tick labels are hidden.
- **Recommendation:** plain-SVG renderer now, JSXGraph if lessons need draggable points or zoom, skip function-plot and Plotly.
- **Side finding:** the dev server has no Google Chrome, so smoke's `channel: "chrome"` fails. The cached Chromium at `~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome` works via a `CHROME` env override.
- Full answer: `docs/briefs/2026-11-27-math-blocks-formulas-katex-and-interacti/frontend.md`.

## Didn't work
- `channel: "chrome"` in Playwright: no Chrome installed. Use `executablePath`.
- `git stash` to diff old vs new build output: untracked PoC sources stayed behind, the old build errored ("not in manifest") and the `&&` chain stopped before `stash pop`. Pop manually, or diff in a second clone.
- Reading JSXGraph colours right after a theme toggle gave old values: JSXGraph text has a 100 ms colour transition. Wait about 400 ms.
- JSXGraph default axes at x=0/y=0 on the box edge: tick labels drawn outside, invisible.
- function-plot defaults: scatter r=1 and thin lines; needs CSS `r: 4.5px`.
- Plain SVG at 390 px: the viewBox scales tick labels to ~6 px. Not fixed in the PoC; size to the container or scale the font.
- No PIL on the server for stitching screenshots; shared the individual PNGs instead.

## Snippets

### Full PoC diff against main (package-lock omitted)

````diff
diff --git a/assets/manifest.js b/assets/manifest.js
index 10fea46..f2790bb 100644
--- a/assets/manifest.js
+++ b/assets/manifest.js
@@ -20,6 +20,9 @@ export const CURRICULUM = {
           { id: "d1a", file: "d1a-big-o.html",          title: "Big-O by counting operations" },
           { id: "d1b", file: "d1b-binary-search.html",  title: "Binary search and its invariant" },
         ]},
+        { slug: "poc", title: "PoC", lessons: [
+          { id: "m0a", file: "m0a-regression.html", title: "PoC: regression line" },
+        ]},
       ],
     },
   ],
diff --git a/assets/runtime/boot.js b/assets/runtime/boot.js
index 28b9297..9d5e820 100644
--- a/assets/runtime/boot.js
+++ b/assets/runtime/boot.js
@@ -6,7 +6,7 @@ import { CURRICULUM, findLesson, neighbours } from "/assets/manifest.js";
 import { h, toast, applyTheme, themeButton } from "./ui.js";
 import { load, touchLesson, markRead, lessonStatus } from "./progress.js";
 
-const WIDGETS = ["playground", "exercise", "stepper", "diagram", "recall"];
+const WIDGETS = ["playground", "exercise", "stepper", "diagram", "recall", "plot"];
 const STATIC_BLOCKS = ["concept", "bridge", "review"];
 export const BLOCK_TYPES = [...STATIC_BLOCKS, ...WIDGETS];
 
diff --git a/assets/styles.css b/assets/styles.css
index 2692458..1ca2e47 100644
--- a/assets/styles.css
+++ b/assets/styles.css
@@ -752,3 +752,32 @@ section.block[data-block="recall"] dl[hidden] { display: none; }
   article.lesson { padding: 1.5rem 1rem 4rem; }
   .sb-toolbar .badge { margin-left: 0; }
 }
+
+/* ---------- PoC #3: math + plot ---------- */
+.math-display { overflow-x: auto; overflow-y: hidden; padding: 0.25rem 0; margin: 0.75rem 0; }
+.katex { font-size: 1.1em; color: var(--fg); }
+section.block[data-block="plot"] .plot-stage { max-width: 640px; }
+.plot-svg { width: 100%; height: auto; display: block; }
+.plot-svg .pl-grid line { stroke: var(--border); stroke-width: 1; }
+.plot-svg .pl-axis text { fill: var(--fg-dim); font: 11px var(--font-mono); }
+.plot-svg .pl-axis line.zero { stroke: var(--fg-faint); stroke-width: 1.2; }
+.plot-svg .pl-fn { fill: none; stroke: var(--accent); stroke-width: 2.5; }
+.plot-svg .pl-points circle { fill: var(--warn-fg); }
+.plot-svg .pl-resid line { stroke: var(--fg-faint); stroke-dasharray: 3 3; }
+.plot-jxg { width: 100%; max-width: 640px; aspect-ratio: 16 / 10; border: 1px solid var(--border); border-radius: 6px; background: var(--bg-card); }
+/* function-plot draws in d3 with its own light styles; these overrides are what a dark theme needs */
+.plot-fp .function-plot text { fill: var(--fg-dim); }
+.plot-fp .function-plot .axis path, .plot-fp .function-plot .axis line { stroke: var(--fg-faint); }
+.plot-fp .function-plot .grid .tick line { stroke: var(--border); }
+.plot-fp .function-plot .canvas, .plot-fp .function-plot .zoom-and-drag { fill: transparent; }
+.plot-fp .function-plot .title, .plot-fp .function-plot .top-right-legend { fill: var(--fg); }
+.plot-controls { display: grid; gap: 0.4rem; margin-top: 0.75rem; max-width: 640px; }
+.plot-param { display: grid; grid-template-columns: 4rem 1fr 4rem; align-items: center; gap: 0.75rem; font: 0.9rem var(--font-mono); color: var(--fg-dim); }
+.plot-param input[type=range] { width: 100%; accent-color: var(--accent); }
+.plot-param input[type=range]:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
+.plot-val { text-align: right; color: var(--fg); }
+.plot-readouts { font: 1rem var(--font-mono); color: var(--fg); padding: 0.4rem 0.6rem; background: var(--bg-alt); border: 1px solid var(--border); border-radius: 6px; }
+.plot-readout { font-weight: 600; color: var(--accent); }
+.plot-fp .function-plot circle { r: 4.5px; }
+.plot-fp .function-plot .line { stroke-width: 2.5px; }
+.plot-fp .function-plot .pl-resid-fp, .plot-fp .function-plot path.line[stroke="var(--fg-faint)"] { stroke-dasharray: 3 3; stroke-width: 1px; }
diff --git a/package.json b/package.json
index 2491661..129e7eb 100644
--- a/package.json
+++ b/package.json
@@ -2,7 +2,7 @@
   "name": "tutor-agent",
   "private": true,
   "version": "3.0.0",
-  "description": "Interactive DSA curriculum for a Python engineer \u2014 agent-authored Markdown sources, rendered to browser-run lessons.",
+  "description": "Interactive DSA curriculum for a Python engineer — agent-authored Markdown sources, rendered to browser-run lessons.",
   "type": "module",
   "engines": {
     "node": ">=20"
@@ -19,9 +19,13 @@
   },
   "devDependencies": {
     "esbuild": "0.24.2",
+    "function-plot": "^1.25.1",
+    "jsxgraph": "^1.11.1",
+    "katex": "^0.16.22",
     "marked": "14.1.4",
     "parse5": "7.2.1",
     "playwright-core": "1.49.1",
+    "plotly.js-dist-min": "^3.0.1",
     "prismjs": "1.29.0",
     "react": "19.0.0",
     "react-dom": "19.0.0",
diff --git a/scripts/build.mjs b/scripts/build.mjs
index a4b3b65..edcef88 100644
--- a/scripts/build.mjs
+++ b/scripts/build.mjs
@@ -14,21 +14,44 @@ import path from "node:path";
 import { pathToFileURL } from "node:url";
 import { Marked } from "marked";
 import YAML from "yaml";
+import katex from "katex";
 
 const root = path.resolve(import.meta.dirname, "..");
 const manifestURL = pathToFileURL(path.join(root, "assets", "manifest.js"));
 
-export const BLOCK_TYPES = ["concept", "bridge", "diagram", "stepper", "playground", "exercise", "review", "recall"];
+export const BLOCK_TYPES = ["concept", "bridge", "diagram", "stepper", "playground", "exercise", "review", "recall", "plot"];
 const CALLOUT_TAGS = { py: "Python", warn: "Gotcha", good: "Do", bad: "Don't", review: "Review" };
-const DEFAULT_TAGS = { bridge: "Python bridge", review: "Code review", diagram: "Mechanism", stepper: "Step through", playground: "Try it", exercise: "Exercise", recall: "Recall" };
+const DEFAULT_TAGS = { bridge: "Python bridge", review: "Code review", diagram: "Mechanism", stepper: "Step through", playground: "Try it", exercise: "Exercise", recall: "Recall", plot: "Explore" };
 const LANG_ALIAS = { js: "javascript", ts: "typescript", py: "python", sh: "bash", "": "none" };
 const RUN_LANGS = ["js", "ts", "jsx", "tsx"];
 
 const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
 const escAttr = (s) => esc(s).replace(/"/g, "&quot;");
 
+// --- Math (PoC #3): $…$ inline, $$…$$ display, rendered to KaTeX HTML at build time.
+// Pandoc rule for inline: no space after the opening $, none before the closing $, no digit after it,
+// so "costs $5 and $10" stays text. A TeX error throws → reported as src/…md:LINE by the caller.
+let pageHasMath = false;
+const tex = (src, displayMode) => {
+  pageHasMath = true;
+  try { return katex.renderToString(src, { displayMode, throwOnError: true, output: "htmlAndMathml", strict: "error" }); }
+  catch (e) { throw new MathError(`math: ${e.message.replace(/^KaTeX parse error: /, "")} in "${src}"`); }
+};
+class MathError extends Error {}
+const mathExtensions = [
+  { name: "mathBlock", level: "block",
+    start: (src) => src.match(/^\$\$/m)?.index,
+    tokenizer(src) { const m = /^\$\$\n?([\s\S]+?)\n?\$\$[ \t]*(?:\n|$)/.exec(src); if (m) return { type: "mathBlock", raw: m[0], text: m[1].trim() }; },
+    renderer: (t) => `<div class="math-display">${tex(t.text, true)}</div>\n` },
+  { name: "mathInline", level: "inline",
+    start: (src) => src.indexOf("$"),
+    tokenizer(src) { const m = /^\$(?!\s)((?:\\.|[^$\\\n])+?)(?<!\s)\$(?!\d)/.exec(src); if (m) return { type: "mathInline", raw: m[0], text: m[1] }; },
+    renderer: (t) => tex(t.text, false) },
+];
+
 const md = new Marked({
   gfm: true,
+  extensions: mathExtensions,
   renderer: {
     code({ text, lang }) {
       const l = (lang || "").split(/\s+/)[0];
@@ -138,6 +161,22 @@ function renderBlock(b, lessonId) {
         if (rest.trim()) inner += `<p class="caption">${inline(rest)}</p>\n`;
         break;
       }
+      case "plot": {
+        // PoC: data-lib picks the renderer (fp = function-plot, jxg = JSXGraph, svg = no library).
+        attrs["data-lib"] = b.attrs.lib || "svg";
+        const spec = json(one("json", true));
+        for (const k of ["x", "y"]) if (!Array.isArray(spec[k]) || spec[k].length !== 2) fail(`"${k}" must be [min, max]`);
+        for (const [name, p] of Object.entries(spec.params || {})) {
+          if (!/^[a-z]\w*$/i.test(name)) fail(`param "${name}" must be an identifier`);
+          if (!(p.min < p.max) || p.value < p.min || p.value > p.max) fail(`param "${name}" needs min < max and min ≤ value ≤ max`);
+        }
+        // Compile every expression once at build time so a typo is a build error, not a blank plot.
+        const names = ["x", "points", ...Object.keys(spec.params || {})];
+        for (const e of [...(spec.fns || []).map(f => f.fn), ...(spec.readouts || []).map(r => r.expr)])
+          try { new Function(...names, `return (${e});`); } catch (err) { fail(`expression "${e}": ${err.message}`); }
+        inner = tag + prose + script(spec);
+        break;
+      }
       case "stepper": {
         attrs["data-kind"] = b.attrs.kind || "queue";
         inner = tag + prose + script(json(one("json", true)));
@@ -217,6 +256,9 @@ export function renderLesson(text, lesson) {
   const seen = new Set();
   for (const b of blocks) { if (seen.has(b.num)) throw new SourceError(b.line, `duplicate block #${b.num}`); seen.add(b.num); }
   const title = meta.title || lesson.title;
+  pageHasMath = false;
+  let body;
+  body = blocks.map(b => { try { return renderBlock(b, lesson.id); } catch (e) { if (e instanceof MathError) throw new SourceError(b.line, `#${b.num} ${b.type}: ${e.message.split("\nPlease report")[0]}`); throw e; } }).join("\n\n");
   return `<!DOCTYPE html>
 <!-- GENERATED from ${lesson.src} by scripts/build.mjs — edit the source, not this file. -->
 <html lang="en">
@@ -226,13 +268,13 @@ export function renderLesson(text, lesson) {
 <title>${esc(lesson.id)}. ${esc(title)} · ${esc(lesson.topic.title)}</title>
 <link rel="icon" href="/assets/favicon.svg">
 <link rel="stylesheet" href="/assets/vendor/prism.css">
-<link rel="stylesheet" href="/assets/styles.css">
+<link rel="stylesheet" href="/assets/styles.css">${pageHasMath ? '\n<link rel="stylesheet" href="/assets/vendor/katex/katex.min.css">' : ""}
 </head>
 <body data-lesson="${escAttr(lesson.id)}" data-level="interactive">
 <article class="lesson">
 <header><h1>${esc(title)}</h1></header>
 
-${blocks.map(b => renderBlock(b, lesson.id)).join("\n\n")}
+${body}
 </article>
 <script type="module" src="/assets/runtime/boot.js"></script>
 </body>
diff --git a/scripts/smoke.mjs b/scripts/smoke.mjs
index 88e887e..7b1da93 100644
--- a/scripts/smoke.mjs
+++ b/scripts/smoke.mjs
@@ -31,7 +31,7 @@ const BASE = `http://localhost:${PORT}`;
 const server = spawn(process.execPath, [path.join(root, "scripts", "dev.mjs")], { env: { ...process.env, PORT: String(PORT) }, stdio: "ignore" });
 await new Promise(r => setTimeout(r, 400));
 
-const browser = await chromium.launch({ channel: "chrome", headless: !headed });
+const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, headless: !headed } : { channel: "chrome", headless: !headed });
 const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } });
 ctx.setDefaultTimeout(8000);
 const failures = [];
@@ -114,6 +114,23 @@ for (const l of lessons) {
       await rc.locator("button", { hasText: "Good" }).click();
       summary.push("recall");
     }
+    for (const pl of await page.locator('section.block[data-block="plot"]').all()) {
+      const id = await pl.getAttribute("id");
+      await pl.locator(".plot-stage > *").first().waitFor({ timeout: 5000 });
+      const ranges = await pl.locator('input[type="range"]').all();
+      const readout = pl.locator(".plot-readout").first();
+      const hasReadout = await readout.count();
+      for (const r of ranges) {
+        const before = hasReadout ? await readout.textContent() : null;
+        await r.focus(); await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowRight");
+        if (hasReadout) {
+          const after = await readout.textContent();
+          if (!/^-?[\d.]+$/.test(after)) fail(l.id, `plot #${id}: readout is "${after}"`);
+          else if (after === before) fail(l.id, `plot #${id}: moving ${await r.getAttribute("aria-label")} did not change the readout`);
+        }
+      }
+      summary.push("plot");
+    }
     const diagrams = await page.locator('section.block[data-block="diagram"] svg').count();
     if (diagrams) summary.push(`diagram×${diagrams}`);
     console.log(`${l.id} ok${summary.length ? " — " + summary.join(", ") : ""}`);
diff --git a/scripts/validate.mjs b/scripts/validate.mjs
index 7ad0430..22306b0 100644
--- a/scripts/validate.mjs
+++ b/scripts/validate.mjs
@@ -17,7 +17,7 @@ import { parseHTML, attr, classes, find, findAll, children, text, line, byTag }
 const root = path.resolve(import.meta.dirname, "..");
 const { CURRICULUM, allLessons } = await import(pathToFileURL(path.join(root, "assets", "manifest.js")));
 
-export const BLOCK_TYPES = ["concept", "bridge", "diagram", "stepper", "playground", "exercise", "review", "recall"];
+export const BLOCK_TYPES = ["concept", "bridge", "diagram", "stepper", "playground", "exercise", "review", "recall", "plot"];
 export const EXERCISE_KINDS = ["predict", "fix", "complete", "mcq"];
 export const STEPPER_KINDS = ["queue", "chain", "timeline", "array"];
 export const CALLOUT_KINDS = ["py", "warn", "good", "bad", "review"];
@@ -182,6 +182,14 @@ for (const file of targets) {
         else spec.steps.forEach((s, j) => { if (!s.state || typeof s.state !== "object") E(b, `step ${j + 1} has no state`); if (!s.label) W(b, `step ${j + 1} has no label`); });
         break;
       }
+      case "plot": {
+        // PoC #3: shape check only; build.mjs already compiled every expression.
+        if (!["svg", "fp", "jxg"].includes(attr(b, "data-lib"))) E(b, `plot data-lib="${attr(b, "data-lib")}" unknown`);
+        if (!spec || !Array.isArray(spec.x) || !Array.isArray(spec.y)) E(b, "plot needs x and y ranges");
+        else if (!(spec.fns?.length || spec.points?.length)) E(b, "plot draws nothing: needs fns or points");
+        if (spec && spec.readouts?.length && !Object.keys(spec.params || {}).length) W(b, "plot has readouts but no params: nothing for the learner to move");
+        break;
+      }
       case "diagram": {
         const svg = children(b).find(c => c.tagName === "svg");
         if (!svg && !spec) E(b, "diagram needs a JSON spec or an inline <svg>");
@@ -206,7 +214,7 @@ for (const file of targets) {
   const need = (type, min, msg) => { if ((counts[type] || 0) < min) (strict ? E : W)(body, msg); };
   need("exercise", 1, "lesson has no exercise block");
   need("recall", 1, "lesson has no recall block");
-  if (!(counts.stepper || counts.diagram)) (strict ? E : W)(body, "lesson has no visual (stepper or diagram)");
+  if (!(counts.stepper || counts.diagram || counts.plot)) (strict ? E : W)(body, "lesson has no visual (stepper, diagram or plot)");
   if (strict && (counts.exercise || 0) < 3) W(body, "interactive lessons should have ≥3 exercises");
   if (!counts.bridge && !findAll(article, n => classes(n).includes("py")).length) W(body, "no Python bridge anywhere in the lesson");
 
diff --git a/scripts/vendor.mjs b/scripts/vendor.mjs
index 35be942..90f0514 100644
--- a/scripts/vendor.mjs
+++ b/scripts/vendor.mjs
@@ -86,3 +86,16 @@ const versions = {};
 for (const dep of ["prismjs", "sucrase", "react", "react-dom"]) versions[dep] = require(`${dep}/package.json`).version;
 await writeFile(path.join(out, "VERSIONS.json"), JSON.stringify(versions, null, 2) + "\n");
 console.log("vendored:", versions);
+
+// --- PoC #3: KaTeX CSS + woff2 fonts (math is rendered at build time; no KaTeX JS in the browser).
+import { readdir, rm } from "node:fs/promises";
+const katexDist = path.dirname(require.resolve("katex/dist/katex.min.css"));
+await rm(path.join(out, "katex"), { recursive: true, force: true });
+await mkdir(path.join(out, "katex", "fonts"), { recursive: true });
+await copyFile(path.join(katexDist, "katex.min.css"), path.join(out, "katex", "katex.min.css"));
+for (const f of await readdir(path.join(katexDist, "fonts"))) if (f.endsWith(".woff2")) await copyFile(path.join(katexDist, "fonts", f), path.join(out, "katex", "fonts", f));
+// The CSS lists woff2, woff and ttf per face; browsers take the first (woff2), so only those ship.
+
+// --- PoC #3: plot candidates.
+await build({ ...common, stdin: { resolveDir: root, contents: `export { default } from "function-plot";` }, outfile: path.join(out, "function-plot.js") });
+await build({ ...common, stdin: { resolveDir: root, contents: `export { default } from "jsxgraph";` }, outfile: path.join(out, "jsxgraph.js") });
````

### assets/runtime/widgets/plot.js (new)

````js
// PoC #3 — plot block: a 2D chart with parameter sliders and live readouts.
// One library-neutral spec (what the author writes); `data-lib` picks the renderer so the three can be
// compared on the same page: svg (no library), fp (function-plot), jxg (JSXGraph).
//
// spec = {
//   x: [min, max], y: [min, max],
//   points: [[x, y], …],                                   optional scatter data
//   params: { m: { min, max, step, value, label? } },      one <input type=range> each
//   fns: [ { fn: "m*x + b", label? } ],                    JS expressions of x + params
//   residuals: true,                                       vertical segments from points to fns[0]
//   readouts: [ { label: "MSE", expr: "…", digits? } ]     JS expressions of points + params
// }

import { h, blockJSON } from "../ui.js";

const compile = (expr, names) => new Function(...names, `"use strict"; return (${expr});`);

export function makeModel(spec) {
  const params = spec.params || {};
  const pnames = Object.keys(params);
  const state = Object.fromEntries(pnames.map(k => [k, params[k].value]));
  const args = () => pnames.map(k => state[k]);
  const fns = (spec.fns || []).map(f => { const c = compile(f.fn, ["x", ...pnames]); return { ...f, f: (x) => c(x, ...args()) }; });
  const readouts = (spec.readouts || []).map(r => { const c = compile(r.expr, ["points", ...pnames]); return { ...r, value: () => c(spec.points || [], ...args()) }; });
  return { spec, state, pnames, fns, readouts };
}

// ---------- renderer 1: plain SVG, styled only by CSS classes (theme tokens) ----------
const SVG = "http://www.w3.org/2000/svg";
const s = (tag, attrs = {}) => { const el = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); return el; };
function niceTicks(lo, hi, n = 6) {
  const step0 = (hi - lo) / n, mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 5, 10].map(m => m * mag).find(st => st >= step0);
  const out = []; for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(10)); return out;
}
const svgRenderer = {
  async create(host, model) {
    const { spec } = model, W = 640, H = 400, P = 36;
    const sx = (x) => P + (x - spec.x[0]) / (spec.x[1] - spec.x[0]) * (W - 2 * P);
    const sy = (y) => H - P - (y - spec.y[0]) / (spec.y[1] - spec.y[0]) * (H - 2 * P);
    const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, class: "plot-svg", role: "img" });
    const grid = s("g", { class: "pl-grid" }), axes = s("g", { class: "pl-axis" });
    for (const t of niceTicks(...spec.x)) { grid.append(s("line", { x1: sx(t), x2: sx(t), y1: P, y2: H - P })); const tx = s("text", { x: sx(t), y: H - P + 16, "text-anchor": "middle" }); tx.textContent = t; axes.append(tx); }
    for (const t of niceTicks(...spec.y)) { grid.append(s("line", { y1: sy(t), y2: sy(t), x1: P, x2: W - P })); const tx = s("text", { x: P - 6, y: sy(t) + 4, "text-anchor": "end" }); tx.textContent = t; axes.append(tx); }
    if (spec.y[0] <= 0 && spec.y[1] >= 0) axes.append(s("line", { x1: P, x2: W - P, y1: sy(0), y2: sy(0), class: "zero" }));
    if (spec.x[0] <= 0 && spec.x[1] >= 0) axes.append(s("line", { y1: P, y2: H - P, x1: sx(0), x2: sx(0), class: "zero" }));
    const clip = s("clipPath", { id: host.id + "-clip" }); clip.append(s("rect", { x: P, y: P, width: W - 2 * P, height: H - 2 * P }));
    const plot = s("g", { "clip-path": `url(#${host.id}-clip)` });
    const res = s("g", { class: "pl-resid" }), lines = model.fns.map((_, i) => s("path", { class: `pl-fn pl-fn-${i}` }));
    const pts = s("g", { class: "pl-points" });
    for (const [x, y] of spec.points || []) pts.append(s("circle", { cx: sx(x), cy: sy(y), r: 4.5 }));
    plot.append(res, ...lines, pts);
    svg.append(clip, grid, axes, plot);
    host.append(svg);
    return {
      update() {
        model.fns.forEach((fn, i) => {
          const N = 120, d = [];
          for (let k = 0; k <= N; k++) { const x = spec.x[0] + (spec.x[1] - spec.x[0]) * k / N; d.push(`${k ? "L" : "M"}${sx(x).toFixed(1)},${sy(fn.f(x)).toFixed(1)}`); }
          lines[i].setAttribute("d", d.join(""));
        });
        res.replaceChildren(...(spec.residuals && model.fns[0] ? (spec.points || []).map(([x, y]) => s("line", { x1: sx(x), x2: sx(x), y1: sy(y), y2: sy(model.fns[0].f(x)) })) : []));
      },
    };
  },
};

// ---------- renderer 2: function-plot (d3) ----------
const fpRenderer = {
  async create(host, model) {
    const { default: functionPlot } = await import("/assets/vendor/function-plot.js");
    const { spec } = model;
    const box = h("div", { class: "plot-fp" }); host.append(box);
    const data = () => [
      ...(spec.residuals && model.fns[0] ? (spec.points || []).map(([x, y]) => ({ points: [[x, y], [x, model.fns[0].f(x)]], fnType: "points", graphType: "polyline", color: "var(--fg-faint)", attr: { class: "pl-resid-fp" } })) : []),
      ...model.fns.map((fn) => ({ fn: (scope) => fn.f(scope.x), graphType: "polyline", color: "var(--accent)" })),
      { points: spec.points || [], fnType: "points", graphType: "scatter", color: "var(--warn-fg)" },
    ];
    const draw = () => functionPlot({ target: box, width: Math.min(640, host.clientWidth || 640), height: 400, grid: true, disableZoom: true,
      xAxis: { domain: spec.x }, yAxis: { domain: spec.y }, data: data() });
    return { update: draw };
  },
};

// ---------- renderer 3: JSXGraph ----------
const jxgRenderer = {
  async create(host, model) {
    const { default: JXG } = await import("/assets/vendor/jsxgraph.js");
    const { spec } = model;
    const box = h("div", { class: "plot-jxg", id: host.id + "-jxg" }); host.append(box);
    // Pad the box so the axis tick labels (drawn outside x=0 / y=0) stay visible.
    const px = (spec.x[1] - spec.x[0]) * 0.07, py = (spec.y[1] - spec.y[0]) * 0.08;
    const board = JXG.JSXGraph.initBoard(box.id, {
      boundingbox: [spec.x[0] - px, spec.y[1] + py / 2, spec.x[1] + px / 2, spec.y[0] - py], axis: true,
      grid: { majorStep: [1, 1], strokeColor: "var(--border)", strokeOpacity: 1 },
      showCopyright: false, showNavigation: false, pan: { enabled: false }, zoom: { enabled: false }, keepAspectRatio: false,
      defaultAxes: { x: { strokeColor: "var(--fg-faint)", ticks: { strokeColor: "var(--border)", label: { strokeColor: "var(--fg-dim)", fontSize: 11 } } },
                     y: { strokeColor: "var(--fg-faint)", ticks: { strokeColor: "var(--border)", label: { strokeColor: "var(--fg-dim)", fontSize: 11 } } } },
    });
    if (spec.residuals && model.fns[0]) for (const [x, y] of spec.points || [])
      board.create("segment", [[x, y], [() => x, () => model.fns[0].f(x)]], { strokeColor: "var(--fg-faint)", dash: 2, fixed: true, highlight: false });
    for (const fn of model.fns) board.create("functiongraph", [(x) => fn.f(x)], { strokeColor: "var(--accent)", strokeWidth: 2.5, highlight: false });
    for (const [x, y] of spec.points || []) board.create("point", [x, y], { name: "", fixed: true, size: 3, fillColor: "var(--warn-fg)", strokeColor: "var(--warn-fg)", highlight: false, showInfobox: false });
    return { update: () => board.update() };
  },
};

const RENDERERS = { svg: svgRenderer, fp: fpRenderer, jxg: jxgRenderer };

export async function mount(block) {
  const spec = blockJSON(block);
  if (!spec) throw new Error("missing spec");
  const model = makeModel(spec);
  const stage = h("div", { class: "plot-stage", id: block.id + "-stage" });
  const controls = h("div", { class: "plot-controls" });
  const outs = model.readouts.map(r => h("output", { class: "plot-readout", "aria-live": "polite" }));
  for (const k of model.pnames) {
    const p = spec.params[k];
    const val = h("output", { class: "plot-val" });
    const input = h("input", { type: "range", min: p.min, max: p.max, step: p.step ?? (p.max - p.min) / 100, value: p.value, "aria-label": p.label || k });
    const show = () => (val.textContent = (+input.value).toFixed(2));
    input.addEventListener("input", () => { model.state[k] = +input.value; show(); refresh(); });
    show();
    controls.append(h("label", { class: "plot-param" }, h("span", { class: "plot-name" }, p.label || k), input, val));
  }
  if (outs.length) controls.append(h("div", { class: "plot-readouts" }, ...model.readouts.map((r, i) => h("span", {}, `${r.label} = `, outs[i]))));
  block.append(stage, controls);
  const t0 = performance.now();
  const view = await RENDERERS[block.dataset.lib || "svg"].create(stage, model);
  block.dataset.mountMs = (performance.now() - t0).toFixed(1);
  function refresh() {
    const t = performance.now();
    view.update();
    model.readouts.forEach((r, i) => { const v = r.value(); outs[i].textContent = Number.isFinite(v) ? v.toFixed(r.digits ?? 3) : "—"; });
    block.dataset.updateMs = (performance.now() - t).toFixed(2);
  }
  refresh();
}
````

### src/dsa/poc/m0a-regression.md (PoC lesson)

````markdown
---
id: m0a
title: "PoC: regression line"
goals: []
sources: []
gaps: []
---

::: concept #01
## Mean squared error
A line $\hat y = mx + b$ predicts $\hat y_i$ for each point $(x_i, y_i)$. Its error is

$$
\mathrm{MSE}(m, b) = \frac{1}{n}\sum_{i=1}^{n}\bigl(y_i - (m x_i + b)\bigr)^2
$$

The minimum is where $\partial\,\mathrm{MSE}/\partial m = 0$ and $\partial\,\mathrm{MSE}/\partial b = 0$. Costs $5 and $10 stay text.
:::

::: plot #02 lib=svg tag="Explore · plain SVG"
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

::: plot #03 lib=fp tag="Explore · function-plot"
Same spec, function-plot renderer.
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

::: plot #04 lib=jxg tag="Explore · JSXGraph"
Same spec, JSXGraph renderer.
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

::: recall #05
### What does MSE measure?
The mean of the squared vertical distances $\left(y_i - \hat y_i\right)^2$.
:::

::: exercise #06 kind=mcq
Doubling every residual multiplies the MSE by
- [ ] $2$
- [x] $4$
- [ ] $\sqrt 2$
```explain
Each term is squared: $(2r)^2 = 4r^2$.
```
:::
````

### poc/sizes.mjs

````js
// Bundle each candidate the way scripts/vendor.mjs would (esbuild, minify, esm) and report raw/gzip/brotli.
import { build } from "esbuild";
import { readFileSync, readdirSync, statSync, mkdirSync } from "node:fs";
import { gzipSync, brotliCompressSync } from "node:zlib";
import path from "node:path";
const root = process.cwd();
const out = path.join(root, "poc/out"); mkdirSync(out, { recursive: true });
const sz = (b) => ({ raw: b.length, gz: gzipSync(b, { level: 9 }).length, br: brotliCompressSync(b).length });
const kb = (n) => (n / 1024).toFixed(0) + " KB";
const row = (name, b) => { const s = sz(b); console.log(name.padEnd(42), kb(s.raw).padStart(8), kb(s.gz).padStart(8), kb(s.br).padStart(8)); };
const bundle = async (name, contents) => {
  await build({ bundle: true, minify: true, format: "esm", target: "es2022", logLevel: "error", stdin: { resolveDir: root, contents }, outfile: path.join(out, name) });
  return readFileSync(path.join(out, name));
};
console.log("file".padEnd(42), "raw".padStart(8), "gzip".padStart(8), "brotli".padStart(8));
// KaTeX: build-time render → browser needs only CSS + fonts. Runtime JS listed for comparison.
row("katex.min.css", readFileSync("node_modules/katex/dist/katex.min.css"));
const fdir = "node_modules/katex/dist/fonts";
const woff2 = readdirSync(fdir).filter(f => f.endsWith(".woff2"));
console.log("katex woff2 fonts:", woff2.length, "files,", kb(woff2.reduce((a, f) => a + statSync(path.join(fdir, f)).size, 0)), "total (loaded on demand, typically 3-5 per page)");
row("katex.js (runtime, NOT needed)", await bundle("katex.js", `export { default } from "katex";`));
row("function-plot.js (esbuild)", await bundle("function-plot.js", `export { default } from "function-plot";`));
row("jsxgraphcore.js (esbuild of dist)", await bundle("jsxgraph.js", `export { default } from "jsxgraph";`));
row("jsxgraph.css", readFileSync("node_modules/jsxgraph/distrib/jsxgraph.css"));
row("plotly.min.js (dist, reference)", readFileSync("node_modules/plotly.js-dist-min/plotly.min.js"));
````

### poc/look.mjs (screenshots + timings, run with CHROME=<path>)

````js
// Screenshots + measurements of the PoC page in real Chrome. node poc/look.mjs
import { spawn } from "node:child_process";
import { chromium } from "playwright-core";
const PORT = 8931, BASE = `http://localhost:${PORT}`;
const srv = spawn(process.execPath, ["scripts/dev.mjs"], { env: { ...process.env, PORT: String(PORT) }, stdio: "ignore" });
await new Promise(r => setTimeout(r, 500));
const browser = await chromium.launch({ executablePath: process.env.CHROME });
const out = "poc/shots";
for (const [theme, w] of [["dark", 1100], ["light", 1100], ["dark", 390], ["light", 390]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: w < 500 ? 2 : 1 });
  await ctx.addInitScript((t) => localStorage.setItem("curriculum-theme", t), theme);
  const page = await ctx.newPage();
  const errors = [], bytes = {};
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => m.type() === "error" && errors.push(m.text()));
  page.on("response", async r => { const u = new URL(r.url()).pathname; try { bytes[u] = (await r.body()).length; } catch {} });
  const t0 = Date.now();
  await page.goto(BASE + "/content/dsa/poc/m0a-regression.html", { waitUntil: "networkidle" });
  const load = Date.now() - t0;
  await page.waitForTimeout(300);
  // move each slider with the keyboard, 10 steps
  for (const id of ["m0a-02", "m0a-03", "m0a-04"]) {
    const r = page.locator(`#${id} input[type=range]`).first();
    await r.focus(); for (let i = 0; i < 10; i++) await page.keyboard.press("ArrowRight");
  }
  const info = await page.evaluate(() => [...document.querySelectorAll('section[data-block=plot]')].map(b => ({
    id: b.id, lib: b.dataset.lib, mountMs: b.dataset.mountMs, updateMs: b.dataset.updateMs,
    mse: b.querySelector(".plot-readout")?.textContent, m: b.querySelector(".plot-val")?.textContent,
    overflow: b.scrollWidth > b.clientWidth + 1,
    // colour the line actually got: resolved via computed style
    lineStroke: (() => { const el = b.querySelector(".pl-fn, .function-plot .line, .plot-jxg path[stroke-width='2.5'], .plot-jxg path"); return el ? getComputedStyle(el).stroke : null; })(),
  })));
  const pageOverflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  if (w === 1100 && theme === "dark") console.log("bytes by file:", Object.fromEntries(Object.entries(bytes).filter(([u]) => /vendor|plot|katex/.test(u)).map(([u, b]) => [u, Math.round(b / 1024) + " KB"])));
  console.log(theme, w, "load", load, "ms", "errors", errors, "pageOverflow", pageOverflow);
  console.table(info);
  for (const id of ["m0a-01", "m0a-02", "m0a-03", "m0a-04"]) await page.locator("#" + id).screenshot({ path: `${out}/${id}-${theme}-${w}.png` });
  await ctx.close();
}
await browser.close(); srv.kill();
````

### poc/theme.mjs (live theme toggle + tab stops)

````js
// Does each renderer follow a live theme toggle without a redraw? And keyboard reachability.
import { spawn } from "node:child_process";
import { chromium } from "playwright-core";
const PORT = 8932;
const srv = spawn(process.execPath, ["scripts/dev.mjs"], { env: { ...process.env, PORT: String(PORT) }, stdio: "ignore" });
await new Promise(r => setTimeout(r, 500));
const browser = await chromium.launch({ executablePath: process.env.CHROME });
const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
await page.goto(`http://localhost:${PORT}/content/dsa/poc/m0a-regression.html`, { waitUntil: "networkidle" });
const strokes = () => page.evaluate(() => ({
  svg: getComputedStyle(document.querySelector("#m0a-02 .pl-fn")).stroke,
  fp: getComputedStyle([...document.querySelectorAll("#m0a-03 path.line")].at(-1)).stroke,
  jxg: getComputedStyle([...document.querySelectorAll("#m0a-04 svg path")].find(p => p.getAttribute("stroke-width") === "2.5") || document.body).stroke,
  jxgLabel: getComputedStyle(document.querySelector("#m0a-04 .JXGtext") || document.body).color,
}));
const before = await strokes();
await page.click(".theme-toggle");
const after = await strokes();
console.log({ before, after });
// Tab order: what receives focus inside each plot block?
const stops = [];
await page.focus("body");
for (let i = 0; i < 40; i++) { await page.keyboard.press("Tab"); stops.push(await page.evaluate(() => { const a = document.activeElement; const b = a.closest("section.block"); return b && b.dataset.block === "plot" ? `${b.id}:${a.tagName.toLowerCase()}${a.type ? "[" + a.type + "]" : ""}` : null; })); }
console.log("tab stops in plot blocks:", stops.filter(Boolean));
await page.locator("#m0a-04").screenshot({ path: "poc/shots/m0a-04-dark-1100-fixed.png" });
await page.locator("#m0a-03").screenshot({ path: "poc/shots/m0a-03-light-1100-fixed.png" });
await browser.close(); srv.kill();
````

### poc/jxgdom.mjs

````js
import { spawn } from "node:child_process";
import { chromium } from "playwright-core";
const PORT = 8933;
const srv = spawn(process.execPath, ["scripts/dev.mjs"], { env: { ...process.env, PORT: String(PORT) }, stdio: "ignore" });
await new Promise(r => setTimeout(r, 500));
const browser = await chromium.launch({ executablePath: process.env.CHROME });
const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
await page.goto(`http://localhost:${PORT}/content/dsa/poc/m0a-regression.html`, { waitUntil: "networkidle" });
const probe = () => page.evaluate(() => {
  const b = document.querySelector("#m0a-04");
  const paths = [...b.querySelectorAll("svg path")].map(p => p.getAttribute("stroke") + "|" + getComputedStyle(p).stroke).slice(0, 4);
  const t = b.querySelector(".JXGtext");
  return { paths, text: t && (t.getAttribute("style") || "").slice(0, 160), textColor: t && getComputedStyle(t).color };
});
console.log(await probe());
await page.click(".theme-toggle"); await page.waitForTimeout(400);
console.log(await probe());
await page.locator("#m0a-04").screenshot({ path: "poc/shots/m0a-04-after-toggle-light.png" });
await browser.close(); srv.kill();
````

### poc/native-functionplot.js

````js
// What an author would write with function-plot directly (no slider/readout support in the library).
const pts = [[1, 1.8], [2, 3.1], [3, 3.9], [4, 5.2], [5, 5.8], [6, 7.1]];
const s = { m: 0.5, b: 0 };
const draw = () => functionPlot({
  target: "#plot", width: 640, height: 400, grid: true, disableZoom: true,
  xAxis: { domain: [0, 7] }, yAxis: { domain: [0, 9] },
  data: [
    ...pts.map(([x, y]) => ({ points: [[x, y], [x, s.m * x + s.b]], fnType: "points", graphType: "polyline" })),
    { fn: (sc) => s.m * sc.x + s.b, graphType: "polyline" },
    { points: pts, fnType: "points", graphType: "scatter" },
  ] });
for (const k of ["m", "b"]) document.getElementById(k).oninput = (e) => { s[k] = +e.target.value; draw(); mse(); };
const mse = () => (document.getElementById("mse").textContent = (pts.reduce((a, [x, y]) => a + (y - (s.m * x + s.b)) ** 2, 0) / pts.length).toFixed(3));
draw(); mse();
// + the <input type=range> × 2 and <output> markup, + CSS for dark mode
````

### poc/native-jsxgraph.js

````js
// What an author would write with JSXGraph directly (sliders and text live inside the board).
const pts = [[1, 1.8], [2, 3.1], [3, 3.9], [4, 5.2], [5, 5.8], [6, 7.1]];
const brd = JXG.JSXGraph.initBoard("plot", { boundingbox: [-0.5, 9.5, 7.5, -0.8], axis: true, showCopyright: false, showNavigation: false });
const m = brd.create("slider", [[0.5, 8.8], [3, 8.8], [-1, 0.5, 3]], { name: "m", snapWidth: 0.05 });
const b = brd.create("slider", [[4, 8.8], [6.5, 8.8], [-2, 0, 4]], { name: "b", snapWidth: 0.1 });
const f = (x) => m.Value() * x + b.Value();
brd.create("functiongraph", [f]);
for (const [x, y] of pts) { brd.create("point", [x, y], { fixed: true, name: "" }); brd.create("segment", [[x, y], [() => x, () => f(x)]], { dash: 2 }); }
brd.create("text", [0.5, 8, () => "MSE = " + (pts.reduce((a, [x, y]) => a + (y - f(x)) ** 2, 0) / pts.length).toFixed(3)]);
// + dark-mode colours on every create() call
````

## Lab files
- `clone/`: `board lab clone` of main with the PoC applied (build.mjs, vendor.mjs, boot.js, styles.css, validate.mjs, smoke.mjs, manifest.js, package.json, new `widgets/plot.js`, `assets/vendor/{katex/,function-plot.js,jsxgraph.js}`, lesson `src/dsa/poc/m0a-regression.md`).
- `clone/poc/sizes.mjs`: bundle sizes; `look.mjs`: screenshots and timings; `theme.mjs`, `jxgdom.mjs`: theme toggle and tab order; `native-*.js`: native author-config equivalents; `latest/`: the latest versions for re-measuring; `shots/`: PNGs (shared at https://share.tailf4707c.ts.net/2026-11-27/tutor-agent-card3/).
- `poc-all.diff`, `build-math-plot.diff`: diffs of the clone vs main (made before the final smoke/validate edits; the Snippets diff above is the current one).
