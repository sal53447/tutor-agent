summary: Card #18 asked for the site-builder side of tree/graph/grid stepper kinds. Answer: hand-rolled SVG with no library. Tree and grid compute their layout; graph uses author x/y on a coarse grid. The tree PoC (heap sift-up, BST, trie) is 1.8 KB gzip, 0.3–0.5 ms per step, npm run check clean. Estimate: tree + base ~1 session, graph ~0.75, grid ~0.5.

# #18 tree-stepper-kinds

## Asked
The author JSON per new stepper kind (tree, graph, DP table), consistent with queue/chain/timeline/array. Fixed author coordinates or computed layout, and what each costs (library vs plain SVG). Gate coverage, effort per kind, and a tree PoC rendering a heap sift-up, aligned with the educator's step sequences.

## Tried
1. Read memory, the #3 report, the site-contract skill, widgets.md, stepper.js, diagram.js, the validate/smoke stepper code, and the curriculum (#6, #17) for M4–M6.
2. Posted a draft shape to `@educator` on the thread; they answered in their `educator.md` (tree/graph/grid, carry-over merge, side panel).
3. `board lab clone 18`, then added `renderTree` + `layoutTree` (pure) to stepper.js and passed a `ctx = {steps}` third argument to renderers so the layout can size for the whole run.
4. Two input forms: level-order `cells` (fixed column per index) and node form (`children: [l, r]` → in-order columns; n-ary → parent centred over its children; `edge` labels for tries).
5. Fixed BST inserts shifting the tree: node form is laid out over the union of all steps, falling back per step when the union isn't a tree (rotation).
6. Shape check `treeStateErrors` in a new `assets/runtime/stepper-spec.js` (validate.mjs can't be imported by vitest because it runs process.exit on import), wired into validate; 7 vitest tests.
7. Smoke: shared `walkSteppers()` checks for NaN/undefined in the SVG on every step; a 390 px check for stepper text under 9 px; fixture smoke no longer requires math on every fixture page.
8. Fixture `fx2-tree.md` (heap, BST, trie). Screenshots and timings via `poc/look.mjs` and `poc/bst.mjs`; layout library sizes measured with esbuild + gzip.

## Found
- Tree code 1.8 KB gzip. Layout libs: @dagrejs/dagre 1.1.4 14 KB, cytoscape 3.30.4 118 KB, elkjs 0.9.3 429 KB (min+gzip).
- Render per step 0.3–0.5 ms; no console errors; no horizontal scroll at 390 px; `npm run check` clean in 63 s.
- Phone (358 px box) value font: 7 nodes 14 px, 15 nodes 10 px (~8 px with a 15-cell array strip), 31 nodes ~7 px → cap at 15 nodes / 4 levels; draw the array strip as its own row.
- BST insert of 7: every other node keeps its cx (8@269 3@119 6@169 10@319 14@369).
- Negative validate test caught an orphan cell, an unknown child and a bad pointer, but reports the HTML line (`d1b…html:1033`); running the same check in build.mjs would give the src line.
- Recommendation: take the educator's names (`level`, `showArray`, `nodes` with `parent`/`side`, `grid`); carry-over merge only for the new kinds (objects merge by key, null deletes; arrays replace); graph from author x/y (5×4 grid) with circle fallback, no dagre unless a layered DAG view is wanted later. Split into 3 cards: tree+base, graph, grid.
- Full answer: `docs/briefs/2026-11-28-stepper-kinds-for-trees-graphs-and-table/frontend.md`.

## Didn't work
- Importing `treeStateErrors` from scripts/validate.mjs in vitest: the module runs and calls process.exit. Put pure checks in `assets/runtime/*-spec.js`.
- `python3 -m http.server` started in a `( … &)` subshell died or served 404 on port 8931 (something else answered); `setsid python3 -m http.server 8937 --directory <clone>` worked.
- Fixture smoke hard-required KaTeX on every fixture page, so a second fixture without math failed until gated.
- `tests/fixtures-build.test.mjs` asserts exactly 1 fixture page; adding fx2 fails it (one-line fix in the real card).
- vitest also collects `docs/agents/test-engineer/reports/5-artifacts/concepts.test.mjs`, which fails in a fresh clone (not this card).

## Snippets

### PoC diff against main (stepper.js, validate.mjs, smoke.mjs, styles.css)

```diff
diff --git a/assets/runtime/widgets/stepper.js b/assets/runtime/widgets/stepper.js
index 1e8131d..e7e02ec 100644
--- a/assets/runtime/widgets/stepper.js
+++ b/assets/runtime/widgets/stepper.js
@@ -185,7 +185,149 @@ export function renderArray(state, prev = {}) {
   return svg;
 }
 
-export const RENDERERS = { queue: renderQueue, chain: renderChain, timeline: renderTimeline, array: renderArray };
+
+// --- kind=tree: binary heaps / BSTs / tries. Layout is computed, never authored.
+//   level-order form: { "cells": [3, 5, null, 9], "array": true }      index i → children 2i+1, 2i+2 (LeetCode / heap form)
+//   node form:        { "nodes": [{ "id": "r", "label": "8", "children": ["a", null], "edge": "c" }] }  first node = root
+//   both:             "mark": [i|id], "pointers": { "i": i|id }, "vars": { … }
+// layoutTree is pure (no DOM) so it is unit-tested; `ctx.steps` lets it size for the deepest step,
+// so nodes never jump when a later step adds a level.
+
+/** Pure layout. Returns { nodes: [{ key, label, depth, slot, edge }], edges: [[parentKey, childKey]], slots, depth }.
+ *  `slot` is a column in [0, slots); depth is the row. */
+export function layoutTree(state, ctx = {}) {
+  if (Array.isArray(state.cells)) {
+    // Full-binary layout: index i sits in a fixed column, so values can swap without anything moving.
+    const deepest = Math.max(state.cells.length, ...(ctx.steps || []).map(s => s.cells?.length || 0));
+    const depth = Math.max(0, Math.floor(Math.log2(Math.max(deepest, 1))));
+    const slots = 2 ** depth;
+    const nodes = [], edges = [];
+    state.cells.forEach((v, i) => {
+      if (v == null) return;
+      const d = Math.floor(Math.log2(i + 1)), pos = i - (2 ** d - 1), span = slots / 2 ** d;
+      nodes.push({ key: i, label: String(v), depth: d, slot: pos * span + span / 2 - 0.5 });
+      if (i > 0 && state.cells[(i - 1) >> 1] != null) edges.push([(i - 1) >> 1, i]);
+    });
+    return { nodes, edges, slots, depth };
+  }
+  // Node form. Lay out the union of all steps once, so inserting a node doesn't shift the others between
+  // steps. If the union isn't a tree (a rotation moves nodes), fall back to this step alone.
+  if (ctx.steps && !ctx.single) {
+    const merged = new Map();
+    for (const st of ctx.steps) for (const n of st.nodes || []) {
+      const m = merged.get(n.id) || { ...n, children: [] };
+      (n.children || []).forEach((c, i) => { if (c != null && m.children[i] == null) m.children[i] = c; });
+      if ((n.children || []).length === 2 && m.children.length < 2) m.children.length = 2;
+      merged.set(n.id, m);
+    }
+    const root = (state.nodes || [])[0]?.id;
+    const nodesU = [...merged.values()].sort((a, b) => (a.id === root ? -1 : b.id === root ? 1 : 0));
+    const U = layoutTree({ nodes: nodesU.map(n => ({ ...n, children: Array.from(n.children, c => c ?? null) })) }, { single: true });
+    const parents = new Map();
+    let ok = U.nodes.length === merged.size;
+    for (const [a, b] of U.edges) { if (parents.has(b)) ok = false; parents.set(b, a); }
+    const own = layoutTree(state, { single: true });
+    // every edge of this step must exist in the union layout
+    if (ok && own.edges.every(([a, b]) => parents.get(b) === a)) {
+      const slot = new Map(U.nodes.map(n => [n.key, n]));
+      return { ...own, nodes: own.nodes.map(n => ({ ...n, slot: slot.get(n.key).slot, depth: slot.get(n.key).depth })), slots: U.slots, depth: U.depth };
+    }
+    return own;
+  }
+  // Binary nodes (exactly 2 children slots) use in-order columns, so a lone right child
+  // sits to the right; other nodes centre over their children (tries, n-ary trees).
+  const list = state.nodes || [];
+  const byId = new Map(list.map(n => [n.id, n]));
+  const out = [], edges = [], seen = new Set();
+  let next = 0, maxD = 0;
+  function place(id, d) {
+    const n = byId.get(id);
+    if (!n || seen.has(id)) return null;
+    seen.add(id);
+    maxD = Math.max(maxD, d);
+    const kids = n.children || [];
+    const rec = { key: id, label: String(n.label ?? ""), depth: d, edge: n.edge };
+    out.push(rec);
+    if (kids.length === 2) {
+      const l = kids[0] != null ? place(kids[0], d + 1) : null;
+      rec.slot = next++;
+      const r = kids[1] != null ? place(kids[1], d + 1) : null;
+      for (const c of [l, r]) if (c) edges.push([id, c.key]);
+    } else {
+      const placed = kids.map(k => (k != null ? place(k, d + 1) : null)).filter(Boolean);
+      for (const c of placed) edges.push([id, c.key]);
+      rec.slot = placed.length ? (placed[0].slot + placed[placed.length - 1].slot) / 2 : next++;
+    }
+    return rec;
+  }
+  if (list.length) place(list[0].id, 0);
+  return { nodes: out, edges, slots: Math.max(next, 1), depth: maxD };
+}
+
+export function renderTree(state, prev = {}, ctx = {}) {
+  const L = layoutTree(state, ctx);
+  const P = layoutTree(prev, ctx);
+  const prevLabel = new Map(P.nodes.map(n => [n.key, n.label]));
+  const r = 19, colW = 50, rowH = 68, pad = 24;
+  const cells = Array.isArray(state.cells) ? state.cells : null;
+  const showArray = cells && state.array;
+  const ptrs = Object.entries(state.pointers || {});
+  const vars = Object.entries(state.vars || {});
+  const arrN = showArray ? Math.max(cells.length, ...(ctx.steps || []).map(s => s.cells?.length || 0)) : 0;
+  const arrCell = 40;
+  const W = Math.min(760, Math.max(320, L.slots * colW + 2 * pad + 40, arrN * arrCell + 2 * pad));
+  const depthRows = Math.max(L.depth, ...(ctx.steps || []).map(s => layoutTree(s).depth)) + 1;
+  const treeH = pad + 8 + depthRows * rowH - (rowH - 2 * r);
+  const arrTop = treeH + 34;
+  const H = (showArray ? arrTop + arrCell + 22 : treeH + 8) + (vars.length ? 30 : 0);
+  const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, class: "st-svg st-tree", style: `max-width: ${W}px` });
+  const x0 = (W - L.slots * colW) / 2;
+  const pos = new Map(L.nodes.map(n => [n.key, { x: x0 + (n.slot + 0.5) * colW, y: pad + 8 + r + n.depth * rowH }]));
+  const mark = new Set(state.mark || []);
+  const prevPtr = prev.pointers || {};
+
+  for (const [a, b] of L.edges) {
+    const p = pos.get(a), q = pos.get(b);
+    svg.appendChild(s("line", { x1: p.x, y1: p.y + r, x2: q.x, y2: q.y - r, class: "st-edge" }));
+    const e = L.nodes.find(n => n.key === b)?.edge;
+    if (e) svg.appendChild(text((p.x + q.x) / 2 + (q.x < p.x ? -8 : q.x > p.x ? 8 : 10), (p.y + q.y) / 2, e, "st-edge-label", q.x < p.x ? "end" : "start"));
+  }
+  for (const n of L.nodes) {
+    const { x, y } = pos.get(n.key);
+    const changed = prevLabel.has(n.key) ? prevLabel.get(n.key) !== n.label : prev.cells || prev.nodes;
+    svg.appendChild(s("g", { class: "st-tnode" + (mark.has(n.key) ? " mark" : "") + (changed ? " new" : "") },
+      s("circle", { cx: x, cy: y, r }),
+      text(x, y, n.label, "", "middle")));
+  }
+  // Pointers sit to the upper right of their node; several on one node stack upwards.
+  const stack = {};
+  for (const [name, at] of ptrs) {
+    const p = pos.get(at);
+    if (!p) continue;
+    const k = (stack[at] = (stack[at] ?? -1) + 1);
+    svg.appendChild(s("g", { class: "st-ptr" + (prevPtr[name] !== at ? " new" : "") },
+      text(p.x + r + 4, p.y - r + 2 - k * 14, name, "st-ptr-label")));
+  }
+  if (showArray) {
+    const ax = (W - arrN * arrCell) / 2;
+    svg.appendChild(text(ax, arrTop - 14, "backing array", "st-title"));
+    cells.forEach((v, i) => {
+      const x = ax + i * arrCell;
+      const changed = prev.cells && JSON.stringify(prev.cells[i]) !== JSON.stringify(v);
+      svg.appendChild(s("g", { class: "st-cell" + (mark.has(i) ? " mark" : "") + (changed ? " new" : "") },
+        s("rect", { x: x + 2, y: arrTop, width: arrCell - 4, height: arrCell - 6, rx: 5 }),
+        text(x + arrCell / 2, arrTop + (arrCell - 6) / 2, v == null ? "" : String(v), "", "middle")));
+      svg.appendChild(text(x + arrCell / 2, arrTop + arrCell + 6, String(i), "st-index", "middle"));
+    });
+  }
+  if (vars.length) {
+    const fmt = (o) => Object.entries(o || {}).map(([k, v]) => `${k} = ${typeof v === "string" ? v : JSON.stringify(v)}`).join("    ");
+    svg.appendChild(text(16, H - 14, fmt(state.vars), fmt(prev.vars) === fmt(state.vars) ? "st-out" : "st-out new"));
+  }
+  return svg;
+}
+
+export const RENDERERS = { queue: renderQueue, chain: renderChain, timeline: renderTimeline, array: renderArray, tree: renderTree };
 
 export function mount(block) {
   const spec = blockJSON(block);
@@ -198,6 +340,7 @@ export function mount(block) {
   block.querySelector(':scope > script[type="application/json"]')?.remove();
 
   const steps = spec.steps;
+  const ctx = { steps: steps.map(st => st.state || {}) }; // renderers that size for the whole run (tree)
   let i = 0, timer = null;
   const stage = h("div", { class: "st-stage" });
   const note = h("div", { class: "st-note" });
@@ -228,7 +371,7 @@ export function mount(block) {
     if (n < 0 || n >= steps.length) { if (n >= steps.length) stopPlay(); return; }
     i = n;
     const step = steps[i];
-    stage.replaceChildren(render(step.state || {}, steps[i - 1]?.state || {}));
+    stage.replaceChildren(render(step.state || {}, steps[i - 1]?.state || {}, ctx));
     note.innerHTML = `<strong>${esc(step.label || `Step ${i + 1}`)}</strong>${step.note ? " — " + step.note : ""}`;
     counter.textContent = `step ${i + 1} of ${steps.length}`;
     prevBtn.disabled = i === 0;
diff --git a/assets/styles.css b/assets/styles.css
index 10957f8..de0d326 100644
--- a/assets/styles.css
+++ b/assets/styles.css
@@ -594,7 +594,12 @@ article.lesson pre.st-code { margin: 0 0 12px; font-size: 13px; }
 .st-arrow, .dg-arrow { fill: var(--dim); }
 .st-edge-label { fill: var(--dim); font-size: 11px; }
 @keyframes st-pop { from { transform: scale(0.92); transform-origin: center; opacity: 0.2; } to { transform: scale(1); opacity: 1; } }
-@media (prefers-reduced-motion: reduce) { .st-box.new rect, .st-out.new, .st-node.new rect, .st-cell.new rect, .st-ptr.new { animation: none; } }
+.st-tnode circle { fill: var(--card); stroke: var(--line); stroke-width: 1.5; }
+.st-tnode text { fill: var(--ink); font-family: var(--mono); font-size: 14px; font-weight: 600; }
+.st-tnode.mark circle { fill: var(--acc); stroke: var(--acc); }
+.st-tnode.mark text { fill: var(--on-acc); }
+.st-tnode.new circle { animation: st-pop 0.45s ease-out; transform-box: fill-box; transform-origin: center; }
+@media (prefers-reduced-motion: reduce) { .st-box.new rect, .st-tnode.new circle, .st-out.new, .st-node.new rect, .st-cell.new rect, .st-ptr.new { animation: none; } }
 
 /* ---------- diagram ---------- */
 .dg-svg { width: 100%; height: auto; display: block; margin: 0; font-family: var(--mono); font-size: 12px; }
diff --git a/scripts/smoke.mjs b/scripts/smoke.mjs
index 51e3a49..d62cb32 100644
--- a/scripts/smoke.mjs
+++ b/scripts/smoke.mjs
@@ -272,6 +272,23 @@ async function checkPlots(page, where) {
   return plots.length;
 }
 
+// --- steppers: Next through every step; every rendered stage must be finite (no NaN coordinates)
+async function walkSteppers(page, id) {
+  let n = 0;
+  for (const st of await page.locator('section.block[data-block="stepper"]').all()) {
+    const sid = await st.getAttribute("id"), next = st.locator("button", { hasText: "Next" });
+    let guard = 0;
+    for (;;) {
+      if (await st.locator(".st-stage svg").evaluate(svg => /NaN|undefined/.test(svg.outerHTML))) fail(id, `stepper #${sid}: NaN/undefined in the SVG at step ${guard + 1}`);
+      if ((await next.isDisabled()) || guard++ >= 60) break;
+      await next.click();
+    }
+    if (!(await st.evaluate(el => el.classList.contains("done")))) fail(id, `stepper #${sid} never reached the last step`);
+    n++;
+  }
+  return n;
+}
+
 // --- fixture pages: test pages outside the manifest (tests/fixtures/pages → fixtures-out/), always run
 // 1100px: no widget errors, KaTeX rendered (inline + display) with its stylesheet, plots pass checkPlots,
 // the first function line follows a live light/dark toggle (stroke = --acc); 390px: no horizontal page scroll,
@@ -292,7 +309,11 @@ for (const id of fixtureIds) {
     await page.waitForFunction(() => [...document.querySelectorAll('section.block[data-block="plot"]')].every(b => b.querySelector(".plot-board svg, .widget-error")));
     for (const b of await page.locator(".widget-error").allTextContents()) fail(id, "widget error: " + b);
     const katex = await page.locator(".katex").count(), display = await page.locator(".math-display .katex").count();
-    if (katex < 1 || display < 1) fail(id, `math: ${katex} .katex, ${display} .math-display .katex (want ≥ 1 each)`);
+    const wantsMath = await page.locator("code", { hasText: "$" }).count() || await page.evaluate(() => document.body.innerHTML.includes("$$") || !!document.querySelector(".math-display"));
+    const steppers = await walkSteppers(page, id);
+    if (steppers) summary.push(`${steppers} stepper${steppers > 1 ? "s" : ""}`);
+    if (!wantsMath && !katex) { /* no math on this fixture */ }
+    else if (katex < 1 || display < 1) fail(id, `math: ${katex} .katex, ${display} .math-display .katex (want ≥ 1 each)`);
     else {
       const font = await page.locator(".katex").first().evaluate(el => getComputedStyle(el).fontFamily);
       if (!font.includes("KaTeX_Main")) fail(id, `math: .katex font-family is "${font}", KaTeX stylesheet not loaded`);
@@ -327,6 +348,9 @@ if (fixtureIds.length) {
       if (w > 390) fail(id + " [390px]", `scrollWidth ${w} > 390`);
       const small = await page.locator(".plot-board .JXGtext").evaluateAll(els => els.map(e => parseFloat(getComputedStyle(e).fontSize)).filter(px => !(px >= 11)));
       if (small.length) fail(id + " [390px]", `${small.length} plot tick labels under 11px (${small.slice(0, 3).join(", ")})`);
+      // Stepper SVGs scale with their viewBox: text must stay legible at phone width.
+      const tiny = await page.locator(".st-svg text").evaluateAll(els => els.filter(e => e.textContent.trim()).map(e => e.getBoundingClientRect().height).filter(h => h > 0 && h < 9));
+      if (tiny.length) fail(id + " [390px]", `${tiny.length} stepper labels render under 9px tall`);
       const scrolls = await page.locator(".math-display").evaluateAll(els => els.some(e => e.scrollWidth > e.clientWidth));
       if (await page.locator(".math-display").count() && !scrolls) fail(id + " [390px]", "no .math-display scrolls sideways (the long formula should)");
     });
diff --git a/scripts/validate.mjs b/scripts/validate.mjs
index 1010622..73e7024 100644
--- a/scripts/validate.mjs
+++ b/scripts/validate.mjs
@@ -21,7 +21,10 @@ const { CURRICULUM, LEVELS, allLessons, courses, neighbours } = await import(pat
 const KATEX_CSS = "/assets/vendor/katex/katex.min.css";
 export const BLOCK_TYPES = ["concept", "bridge", "diagram", "stepper", "playground", "exercise", "review", "recall", "plot"];
 export const EXERCISE_KINDS = ["predict", "fix", "complete", "mcq"];
-export const STEPPER_KINDS = ["queue", "chain", "timeline", "array"];
+export const STEPPER_KINDS = ["queue", "chain", "timeline", "array", "tree"];
+import { treeStateErrors } from "../assets/runtime/stepper-spec.js";
+
+
 export const CALLOUT_KINDS = ["py", "warn", "good", "bad", "review"];
 export const CODE_LANGS = ["javascript", "typescript", "python", "jsx", "tsx", "bash", "json", "css", "markup", "html", "sql", "yaml", "http", "docker", "nginx", "markdown", "diff", "toml", "ini", "text", "none"];
 const LANG_ATTR = ["js", "ts", "jsx", "tsx"];
@@ -216,7 +219,11 @@ for (const file of targets) {
         const kind = attr(b, "data-kind") || "queue";
         if (!STEPPER_KINDS.includes(kind)) E(b, `stepper data-kind="${kind}" must be one of ${STEPPER_KINDS.join("|")}`);
         if (!spec || !Array.isArray(spec.steps) || spec.steps.length < 2) E(b, "stepper needs ≥2 steps");
-        else spec.steps.forEach((s, j) => { if (!s.state || typeof s.state !== "object") E(b, `step ${j + 1} has no state`); if (!s.label) W(b, `step ${j + 1} has no label`); });
+        else spec.steps.forEach((s, j) => {
+          if (!s.state || typeof s.state !== "object") E(b, `step ${j + 1} has no state`);
+          else if (kind === "tree") for (const m of treeStateErrors(s.state)) E(b, `tree step ${j + 1}: ${m}`);
+          if (!s.label) W(b, `step ${j + 1} has no label`);
+        });
         break;
       }
       case "diagram": {
```

### assets/runtime/stepper-spec.js (new)
```js
// Stepper state shapes that need more than "is an object": pure checks shared by validate.mjs and tests.

/** Shape errors for one kind=tree state (pure; also used by tests). */
export function treeStateErrors(st) {
  const errs = [];
  const hasCells = Array.isArray(st.cells), hasNodes = Array.isArray(st.nodes);
  if (hasCells === hasNodes) return ["needs exactly one of \"cells\" (level order) or \"nodes\""];
  const keys = new Set();
  if (hasCells) {
    if (st.cells.length > 31) errs.push(`${st.cells.length} cells: more than 5 levels won't fit a phone`);
    st.cells.forEach((v, i) => {
      if (v == null) return;
      if (typeof v === "object") errs.push(`cells[${i}] must be a scalar or null`);
      if (i > 0 && st.cells[(i - 1) >> 1] == null) errs.push(`cells[${i}] has no parent (cells[${(i - 1) >> 1}] is null)`);
      keys.add(i);
    });
  } else {
    const ids = st.nodes.map(n => n.id);
    const dup = ids.find((id, i) => ids.indexOf(id) !== i);
    if (dup != null) errs.push(`duplicate node id "${dup}"`);
    const byId = new Map(st.nodes.map(n => [n.id, n]));
    const seen = new Set();
    const walk = (id) => {
      if (seen.has(id)) { errs.push(`node "${id}" is reached twice (cycle or shared child)`); return; }
      seen.add(id);
      for (const c of byId.get(id).children || []) {
        if (c == null) continue;
        if (!byId.has(c)) errs.push(`node "${id}" has unknown child "${c}"`); else walk(c);
      }
    };
    if (st.nodes.length) walk(st.nodes[0].id);
    for (const id of ids) if (!seen.has(id)) errs.push(`node "${id}" is not reachable from the root (the first node)`);
    ids.forEach(id => keys.add(id));
  }
  for (const m of st.mark || []) if (!keys.has(m)) errs.push(`mark ${JSON.stringify(m)} is not a node`);
  for (const [k, v] of Object.entries(st.pointers || {})) if (!keys.has(v)) errs.push(`pointer ${k}=${JSON.stringify(v)} is not a node`);
  if (st.array && !hasCells) errs.push(`"array": true needs the "cells" form`);
  return errs;
}
```

### tests/tree.test.mjs (new)
```js
import { describe, it, expect } from "vitest";
import { layoutTree } from "../assets/runtime/widgets/stepper.js";
import { treeStateErrors } from "../assets/runtime/stepper-spec.js";

const slots = (L) => Object.fromEntries(L.nodes.map(n => [n.key, [n.depth, n.slot]]));

describe("layoutTree", () => {
  it("level order: index i keeps its column, children under parents", () => {
    const L = layoutTree({ cells: [3, 5, 8, 9, 6, 10, 12, 2] });
    expect(L.depth).toBe(3);
    expect(L.slots).toBe(8);
    const s = slots(L);
    expect(s[0]).toEqual([0, 3.5]);
    expect(s[7]).toEqual([3, 0]);
    expect(L.edges).toContainEqual([3, 7]);
  });
  it("level order: sizes for the deepest step, so step 1 doesn't rescale when a level is added", () => {
    const steps = [{ cells: [3, 5, 8, 9, 6, 10, 12] }, { cells: [3, 5, 8, 9, 6, 10, 12, 2] }];
    expect(slots(layoutTree(steps[0], { steps }))[0]).toEqual(slots(layoutTree(steps[1], { steps }))[0]);
  });
  it("binary node form: a lone right child sits right of its parent", () => {
    const s = slots(layoutTree({ nodes: [{ id: "a", children: [null, "b"] }, { id: "b" }] }));
    expect(s.b[1]).toBeGreaterThan(s.a[1]);
  });
  it("node form: inserting a leaf doesn't move the other nodes", () => {
    const base = [{ id: "8", children: ["3", "10"] }, { id: "3", children: ["1", "6"] }, { id: "10", children: [null, "14"] }, { id: "1" }, { id: "6" }, { id: "14" }];
    const after = [...base.slice(0, 4), { id: "6", children: [null, "7"] }, { id: "14" }, { id: "7" }];
    const steps = [{ nodes: base }, { nodes: after }];
    const a = slots(layoutTree(steps[0], { steps })), b = slots(layoutTree(steps[1], { steps }));
    for (const id of ["8", "3", "10", "1", "6", "14"]) expect(a[id]).toEqual(b[id]);
  });
  it("node form: a rotation (union not a tree) falls back to per-step layout", () => {
    const s1 = { nodes: [{ id: "x", children: ["y", null] }, { id: "y" }] };
    const s2 = { nodes: [{ id: "y", children: [null, "x"] }, { id: "x" }] };
    const L = layoutTree(s2, { steps: [s1, s2] });
    expect(slots(L).x[1]).toBeGreaterThan(slots(L).y[1]);
  });
});

describe("treeStateErrors", () => {
  it("accepts the two forms", () => {
    expect(treeStateErrors({ cells: [1, 2, null, 4], mark: [3], pointers: { i: 0 }, array: true })).toEqual([]);
    expect(treeStateErrors({ nodes: [{ id: "r", children: ["a"] }, { id: "a" }], mark: ["a"] })).toEqual([]);
  });
  it("catches orphan cells, unknown children, cycles, unreachable nodes, bad marks", () => {
    expect(treeStateErrors({ cells: [1, null, 3, 4] })[0]).toMatch(/cells\[3\] has no parent/);
    expect(treeStateErrors({ nodes: [{ id: "r", children: ["zz"] }] })[0]).toMatch(/unknown child/);
    expect(treeStateErrors({ nodes: [{ id: "r", children: ["a"] }, { id: "a", children: ["r"] }] }).join()).toMatch(/reached twice/);
    expect(treeStateErrors({ nodes: [{ id: "r" }, { id: "lost" }] })[0]).toMatch(/not reachable/);
    expect(treeStateErrors({ cells: [1], pointers: { i: 4 } })[0]).toMatch(/pointer i=4/);
    expect(treeStateErrors({ cells: [1], nodes: [] })[0]).toMatch(/exactly one/);
  });
});
```

### tests/fixtures/pages/fx2-tree.md (new)
````markdown
---
id: fx2
title: Tree stepper fixture
goals: [watch a heap sift up, see a BST and a trie]
---

::: concept #01
## Trees in the stepper
PoC for card #18: `kind=tree`, computed layout.
:::

::: stepper #02 kind=tree title="Sift-up after push"
Push 2 into a min-heap and watch it climb.
```json
{ "code": "push(x) {\n  this.a.push(x);\n  let i = this.a.length - 1;\n  while (i > 0) {\n    const p = (i - 1) >> 1;\n    if (this.a[p] <= this.a[i]) break;\n    [this.a[p], this.a[i]] = [this.a[i], this.a[p]];\n    i = p;\n  }\n}",
  "steps": [
    { "label": "A valid min-heap", "line": 1, "note": "Every parent is ≤ its children. The tree is only a picture of the array: children of <code>i</code> sit at <code>2i+1</code> and <code>2i+2</code>.",
      "state": { "cells": [3, 5, 8, 9, 6, 10, 12], "array": true, "vars": { "x": 2 } } },
    { "label": "Push at the end", "line": 2, "note": "The new value goes in the first free slot, index 7: a new leaf under 9. The shape stays complete.",
      "state": { "cells": [3, 5, 8, 9, 6, 10, 12, 2], "array": true, "mark": [7], "pointers": { "i": 7 }, "vars": { "x": 2 } } },
    { "label": "Compare with parent", "line": 6, "note": "Parent of 7 is <code>(7-1)&gt;&gt;1 = 3</code>. 9 &gt; 2, so the heap order is broken here.",
      "state": { "cells": [3, 5, 8, 9, 6, 10, 12, 2], "array": true, "mark": [3, 7], "pointers": { "i": 7, "p": 3 }, "vars": { "i": 7, "p": 3 } } },
    { "label": "Swap up", "line": 7, "note": "Swap 2 and 9. Only one path changes; the siblings are untouched.",
      "state": { "cells": [3, 5, 8, 2, 6, 10, 12, 9], "array": true, "mark": [3], "pointers": { "i": 3 }, "vars": { "i": 3 } } },
    { "label": "Compare again", "line": 6, "note": "Parent of 3 is 1. 5 &gt; 2: swap again.",
      "state": { "cells": [3, 5, 8, 2, 6, 10, 12, 9], "array": true, "mark": [1, 3], "pointers": { "i": 3, "p": 1 }, "vars": { "i": 3, "p": 1 } } },
    { "label": "Swap up", "line": 7,
      "state": { "cells": [3, 2, 8, 5, 6, 10, 12, 9], "array": true, "mark": [1], "pointers": { "i": 1 }, "vars": { "i": 1 } } },
    { "label": "Compare with root", "line": 6, "note": "Parent of 1 is 0. 3 &gt; 2.",
      "state": { "cells": [3, 2, 8, 5, 6, 10, 12, 9], "array": true, "mark": [0, 1], "pointers": { "i": 1, "p": 0 }, "vars": { "i": 1, "p": 0 } } },
    { "label": "New minimum at root", "line": 8, "note": "<code>i</code> is 0: the loop ends. 3 swaps for 8 values: at most <code>log₂ n</code>, one per level.",
      "state": { "cells": [2, 3, 8, 5, 6, 10, 12, 9], "array": true, "mark": [0], "pointers": { "i": 0 }, "vars": { "swaps": 3 } } }
  ] }
```
:::

::: stepper #03 kind=tree title="BST insert"
Node form: `children` is `[left, right]`, `null` for a missing side.
```json
{ "steps": [
    { "label": "A BST", "state": { "nodes": [
      { "id": "8", "label": 8, "children": ["3", "10"] }, { "id": "3", "label": 3, "children": ["1", "6"] },
      { "id": "10", "label": 10, "children": [null, "14"] }, { "id": "1", "label": 1 }, { "id": "6", "label": 6 }, { "id": "14", "label": 14 } ] } },
    { "label": "Insert 7: go left", "state": { "mark": ["8"], "pointers": { "cur": "8" }, "vars": { "key": 7 }, "nodes": [
      { "id": "8", "label": 8, "children": ["3", "10"] }, { "id": "3", "label": 3, "children": ["1", "6"] },
      { "id": "10", "label": 10, "children": [null, "14"] }, { "id": "1", "label": 1 }, { "id": "6", "label": 6 }, { "id": "14", "label": 14 } ] } },
    { "label": "Then right, right", "state": { "mark": ["6"], "pointers": { "cur": "6" }, "vars": { "key": 7 }, "nodes": [
      { "id": "8", "label": 8, "children": ["3", "10"] }, { "id": "3", "label": 3, "children": ["1", "6"] },
      { "id": "10", "label": 10, "children": [null, "14"] }, { "id": "1", "label": 1 }, { "id": "6", "label": 6 }, { "id": "14", "label": 14 } ] } },
    { "label": "Attach as a leaf", "state": { "mark": ["7"], "vars": { "key": 7 }, "nodes": [
      { "id": "8", "label": 8, "children": ["3", "10"] }, { "id": "3", "label": 3, "children": ["1", "6"] },
      { "id": "10", "label": 10, "children": [null, "14"] }, { "id": "1", "label": 1 }, { "id": "6", "label": 6, "children": [null, "7"] }, { "id": "14", "label": 14 }, { "id": "7", "label": 7 } ] } }
  ] }
```
:::

::: stepper #04 kind=tree title="Trie"
N-ary node form with `edge` labels.
```json
{ "steps": [
    { "label": "car, cat", "state": { "nodes": [
      { "id": "r", "label": "", "children": ["c"] }, { "id": "c", "label": "", "edge": "c", "children": ["ca"] },
      { "id": "ca", "label": "", "edge": "a", "children": ["car", "cat"] }, { "id": "car", "label": "✓", "edge": "r" }, { "id": "cat", "label": "✓", "edge": "t" } ] } },
    { "label": "Add cow", "state": { "mark": ["cow"], "nodes": [
      { "id": "r", "label": "", "children": ["c"] }, { "id": "c", "label": "", "edge": "c", "children": ["ca", "co"] },
      { "id": "ca", "label": "", "edge": "a", "children": ["car", "cat"] }, { "id": "car", "label": "✓", "edge": "r" }, { "id": "cat", "label": "✓", "edge": "t" },
      { "id": "co", "label": "", "edge": "o", "children": ["cow"] }, { "id": "cow", "label": "✓", "edge": "w" } ] } }
  ] }
```
:::
````

### poc/look.mjs (screenshots, text size, render timing)
```js
// Screenshots of fx2's steppers: every step of #02 at 1100px dark, plus 390px light/dark; text heights; render timings.
import { chromium } from "playwright";
const base = process.argv[2], out = new URL("./shots/", import.meta.url).pathname;
const browser = await chromium.launch({ executablePath: process.env.CHROME });
for (const [w, theme] of [[1100, "dark"], [1100, "light"], [390, "light"], [390, "dark"]]) {
  const page = await browser.newPage({ viewport: { width: w, height: 900 }, colorScheme: theme });
  const errs = []; page.on("pageerror", e => errs.push(e.message)); page.on("console", m => m.type() === "error" && errs.push(m.text()));
  await page.goto(base + "/fixtures-out/fx2.html");
  await page.evaluate(t => document.documentElement.dataset.theme = t, theme);
  await page.waitForSelector("#fx2-02 .st-stage svg");
  for (const id of ["02", "03", "04"]) {
    const st = page.locator(`#fx2-${id}`);
    const next = st.locator("button", { hasText: "Next" });
    let k = 1;
    const shoot = async () => { await page.waitForTimeout(500); await st.screenshot({ path: `${out}${w}-${theme}-${id}-step${k}.png` }); };
    if (w === 1100 && theme === "dark" && id === "02") { await shoot(); while (!(await next.isDisabled())) { await next.click(); k++; await shoot(); } }
    else { while (!(await next.isDisabled())) { await next.click(); k++; } await shoot(); }
  }
  const h = await page.locator(".st-tree text").evaluateAll(els => els.filter(e => e.textContent.trim()).map(e => +e.getBoundingClientRect().height.toFixed(1)));
  const timing = await page.evaluate(async () => {
    const { renderTree } = await import("/assets/runtime/widgets/stepper.js");
    const st = { cells: [2, 3, 8, 5, 6, 10, 12, 9], array: true, mark: [0], pointers: { i: 0 } };
    const t0 = performance.now(); for (let i = 0; i < 200; i++) renderTree(st, st, { steps: [st] }); return (performance.now() - t0) / 200;
  });
  console.log(w, theme, "min text px", Math.min(...h), "render ms", timing.toFixed(3), "scrollWidth", await page.evaluate(() => document.documentElement.scrollWidth), errs.length ? "ERRORS " + errs.join("|") : "no console errors");
  await page.close();
}
await browser.close();
```

### poc/bst.mjs (BST stability, phone legibility by size)
```js
import { chromium } from "playwright";
const out = new URL("./shots/", import.meta.url).pathname;
const b = await chromium.launch({ executablePath: process.env.CHROME });
const page = await b.newPage({ viewport: { width: 1100, height: 900 } });
await page.goto(process.argv[2] + "/fixtures-out/fx2.html");
await page.evaluate(() => document.documentElement.dataset.theme = "light");
const st = page.locator("#fx2-03"); await st.locator(".st-stage svg").waitFor();
const pos = async () => st.locator(".st-tnode").evaluateAll(g => g.map(e => e.textContent + "@" + e.querySelector("circle").getAttribute("cx")).join(" "));
const a = await pos(); await st.screenshot({ path: out + "1100-light-03-step1.png" });
for (let i = 0; i < 3; i++) await st.locator("button", { hasText: "Next" }).click();
console.log("step1", a, "\nstep4", await pos());
// phone legibility vs size: render full heaps of 7, 15, 31 nodes at 390px
for (const n of [7, 15, 31]) {
  const px = await page.evaluate(async (n) => {
    const { renderTree } = await import("/assets/runtime/widgets/stepper.js");
    const box = Object.assign(document.createElement("div"), { style: "width:358px" }); document.body.prepend(box);
    for (const arr of [false, true]) box.appendChild(renderTree({ level: null, cells: Array.from({ length: n }, (_, i) => i + 10), array: arr }));
    const hs = [...box.querySelectorAll("svg")].map(svg => Math.min(...[...svg.querySelectorAll(".st-tnode text, .st-cell text")].map(t => t.getBoundingClientRect().height)));
    box.remove(); return hs.map(h => h.toFixed(1));
  }, n);
  console.log(`${n} nodes in 358px: smallest value text ${px[0]}px tall (tree only), ${px[1]}px (with array strip)`);
}
await b.close();
```

### Library sizes (poc/libs)

```bash
npm i @dagrejs/dagre@1.1.4 cytoscape@3.30.4 elkjs@0.9.3 esbuild@0.24.0
for m in @dagrejs/dagre cytoscape elkjs/lib/elk.bundled.js; do
  echo "import * as x from '$m'; globalThis.x=x;" > e.mjs
  npx esbuild e.mjs --bundle --minify --format=esm --log-level=error > out.js
  echo $m $(( $(wc -c <out.js)/1024 ))KB $(( $(gzip -9c out.js | wc -c)/1024 ))KB
done
```

### Running

```bash
CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run check
setsid python3 -m http.server 8937 --bind 127.0.0.1 --directory <clone> &
CHROME=… node poc/look.mjs http://127.0.0.1:8937
```

## Lab files
- `clone/`: board lab clone with the PoC (stepper.js, stepper-spec.js, validate.mjs, smoke.mjs, styles.css, fx2 fixture, tree test).
- `poc/look.mjs`, `poc/bst.mjs`: Playwright screenshots, timings, phone legibility, BST stability.
- `poc/shots/`: PNGs (10 shared at share.tailf4707c.ts.net/2026-11-28/card18-tree-stepper/).
- `poc/libs/`: dagre/cytoscape/elkjs size measurement.
- `poc/poc.diff`: the diff above.
- `traces.mjs`: the educator's trace generator (theirs, not mine).

## Follow-up: limits at 375 px (PM round 2)

Stage 343 px. Value/smallest text: tree 15 nodes 9.8/8.4 px OK; tree+strip 7.9/5.8 too small; 15-cell strip (= array kind) 6.8/5.0 too small; graph 10 nodes/14 weighted directed edges on a 5×4 grid 12.1/9.5 OK; grid 7×7+heads 15/11 OK, no scaling. The array kind was added in restart commit f4173a3, so its cost cannot be isolated.

### clone/mock/limits.html
```html
<!doctype html><html data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="/assets/styles.css"><style>body{margin:0;padding:16px} h3{font:600 13px sans-serif;margin:16px 0 4px}</style></head>
<body><article class="lesson" style="padding:0">
<h3>tree 15 nodes, no strip</h3><div id="t15" class="st-stage"></div>
<h3>tree 15 nodes + strip (PoC: strip sets width)</h3><div id="t15s" class="st-stage"></div>
<h3>strip as own row (15 cells)</h3><div id="strip" class="st-stage"></div>
<h3>graph 10 nodes / 14 directed weighted edges, 5×4 author grid</h3><div id="g" class="st-stage"></div>
<h3>grid 7×7 + heads (edit distance)</h3><div id="d" class="st-stage"></div>
</article>
<script type="module">
import { renderTree, renderArray } from "/assets/runtime/widgets/stepper.js";
const NS = "http://www.w3.org/2000/svg";
const s = (t, a = {}, ...c) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); c.forEach(x => e.append(x)); return e; };
const T = (x, y, str, cls = "", anc = "middle") => s("text", { x, y, class: "st-text " + cls, "text-anchor": anc, "dominant-baseline": "middle" }, String(str));
const cells = Array.from({ length: 15 }, (_, i) => i * 7 + 10);
t15.append(renderTree({ cells, mark: [3], pointers: { i: 3 } }));
t15s.append(renderTree({ cells, array: true, mark: [3] }));
strip.append(renderArray({ cells, mark: [3] }));
// graph mock: author grid x 0-4, y 0-3, colW 84, rowH 76, r 20
const N = [["A",0,0],["B",1,0],["C",3,0],["D",4,1],["E",2,1],["F",0,2],["G",1,3],["H",3,2],["I",4,3],["J",2,3]];
const E = [["A","B",4],["A","F",2],["B","E",3],["B","C",7],["C","D",1],["E","C",2],["E","H",5],["F","G",3],["F","E",6],["G","J",2],["J","H",4],["H","D",3],["H","I",2],["J","I",9]];
const cw = 84, rh = 76, r = 20, W = 4 * cw + 2 * 30, H = 3 * rh + 2 * 30;
const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, class: "st-svg", style: `max-width:${W}px` });
svg.append(s("defs", {}, s("marker", { id: "ga", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto" }, s("path", { d: "M0,0 L10,5 L0,10 z", class: "st-arrow" }))));
const P = Object.fromEntries(N.map(([id, x, y]) => [id, [30 + x * cw, 30 + y * rh]]));
for (const [a, b, w] of E) { const [x1, y1] = P[a], [x2, y2] = P[b], d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d;
  svg.append(s("line", { x1: x1 + ux * r, y1: y1 + uy * r, x2: x2 - ux * (r + 2), y2: y2 - uy * (r + 2), class: "st-edge", "marker-end": "url(#ga)" }));
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2; svg.append(s("rect", { x: mx - 8, y: my - 8, width: 16, height: 16, rx: 4, fill: "var(--card)" }), T(mx, my, w, "st-edge-label")); }
for (const [id] of N) { const [x, y] = P[id]; svg.append(s("g", { class: "st-tnode" + (id === "E" ? " mark" : "") }, s("circle", { cx: x, cy: y, r }), T(x, y, id))); }
g.append(svg);
// grid mock: edit distance "kitten"→"sitting" trimmed to 6x6 + ε = 7x7, heads row/col, cell 40
const a = "ε" + "kitten".slice(0, 6), b = "ε" + "sittin".slice(0, 6), c = 40, ox = 24, oy = 24;
const gs = s("svg", { viewBox: `0 0 ${ox + 7 * c + 8} ${oy + 7 * c + 8}`, class: "st-svg", style: `max-width:${ox + 7 * c + 8}px` });
for (let i = 0; i < 7; i++) { gs.append(T(ox + i * c + c / 2, 12, b[i], "st-index"), T(12, oy + i * c + c / 2, a[i], "st-index"));
  for (let j = 0; j < 7; j++) { const v = i === 0 ? j : j === 0 ? i : (i + j) % 4; gs.append(s("g", { class: "st-cell" + (i === 4 && j === 4 ? " mark" : "") }, s("rect", { x: ox + j * c + 2, y: oy + i * c + 2, width: c - 4, height: c - 4, rx: 4 }), T(ox + j * c + c / 2, oy + i * c + c / 2, i > 4 || (i === 4 && j > 4) ? "" : v))); } }
d.append(gs);
window.ready = true;
</script></body></html>
```

### poc/limits.mjs
```js
import { chromium } from "playwright";
const b = await chromium.launch({ executablePath: process.env.CHROME });
for (const theme of ["light", "dark"]) {
  const p = await b.newPage({ viewport: { width: 375, height: 1400 } });
  await p.goto(process.argv[2] + "/mock/limits.html"); await p.evaluate(t => document.documentElement.dataset.theme = t, theme);
  await p.waitForFunction(() => window.ready);
  const r = await p.evaluate(() => [...document.querySelectorAll(".st-stage")].map(st => {
    const svg = st.querySelector("svg"), vb = svg.viewBox.baseVal, k = svg.getBoundingClientRect().width / vb.width;
    const fs = [...svg.querySelectorAll("text")].filter(t => t.textContent.trim()).map(t => parseFloat(getComputedStyle(t).fontSize) * k);
    return `${st.id}: stage ${Math.round(st.getBoundingClientRect().width)}px, viewBox ${Math.round(vb.width)} → scale ${k.toFixed(2)}, smallest text ${Math.min(...fs).toFixed(1)}px, value text ${Math.max(...fs).toFixed(1)}px`;
  }));
  if (theme === "light") console.log(r.join("\n"), "\nscrollWidth", await p.evaluate(() => document.documentElement.scrollWidth));
  await p.screenshot({ path: new URL(`./shots/375-limits-${theme}.png`, import.meta.url).pathname, fullPage: true });
  await p.close();
}
await b.close();
```
