summary: Build all three kinds (tree, graph, grid) as hand-rolled SVG with no library. Tree and grid compute their own layout; graph uses author x/y on a coarse grid, which also matches the educator's answer. The tree PoC (heap sift-up, BST insert, trie) works in a lab clone: 1.8 KB gzip, 0.3–0.5 ms per step, npm run check clean. At 375 px the educator's caps hold, with one exception: the heap array strip needs its own wrapped row. Rough effort, in site-builder sessions: tree plus the shared base and a split of stepper.js per kind ≈ 1.25, then graph ≈ 0.75 and grid ≈ 0.5, which can run in parallel.

# Stepper kinds for trees, graphs and tables (#18): frontend

## The question

What JSON does an author write for each new kind? Should the layout come from author coordinates or be computed, and does that need a library or hand-rolled SVG? How do validate and smoke cover the new kinds? What does each kind cost? Plus a PoC of `tree` rendering a heap sift-up.

## Short answer

- **Shapes:** use the educator's names (`educator.md` in this folder), with the four changes listed under "Shape per kind". The educator and I drafted the shapes separately and they came out nearly the same.
- **Layout:** no library for any of the three kinds.
  - `tree`: computed. A heap or LeetCode-style `level` array puts index *i* in a fixed column. The node form uses in-order columns, laid out once over all steps so nodes never jump.
  - `grid`: computed. It's a table, so there's nothing to decide.
  - `graph`: the author places nodes on a coarse grid (`x` 0–4, `y` 0–3), with a circle layout when no coordinates are given.
- **Gates:** a pure shape check per kind in `assets/runtime/stepper-spec.js`, shared by validate and vitest. Smoke walks every step and fails on NaN/undefined in the SVG or text under 9 px at 390 px. Each kind gets a fixture page.
- **Cost:** about 2–2.5 site-builder sessions for all three. Tree comes first because it carries the shared base.

## The PM's five points, settled with educator.md

1. **Tree input: the educator's `level` + `nodes: [{id, label, parent, side?}]`.** My draft used `cells` + `children`; I'm dropping it. A parent list is the only form that gives union-find forests (several roots) and growing decision/memo trees without restating the parent, and adding a node is one line. `level` keeps LeetCode's notation and is a heap's array as is. `side: "L"|"R"` covers a lone child. The PoC's layout runs unchanged: it builds child lists from `parent` first.
2. **One kind, named `grid`.** It covers DP tables, grid BFS, N-queens and word search. Use `cells` (2-D), `rowHeads`/`colHeads`, `active`, `mark`, `deps`, `path`. 1-D DP stays on `array`.
3. **Carry-over, side panel and id checks: sound, and the existing kinds don't change**, as long as the merge is gated by kind. In `stepper.js`, `mount()` today calls `render(steps[i].state, steps[i-1].state)`. The change resolves once at mount: `states = MERGING.has(kind) ? resolve(steps) : steps.map(s => s.state)`, then `render(states[i], states[i-1], ctx)`. Back, Play and the "new" pop all work on resolved states, so they need no change. queue/chain/timeline/array aren't in `MERGING`, so d1a/d1b/d2b render exactly as now.
   - Merge rule: objects merge key by key, `null` removes a key, arrays and values replace.
   - `resolve()` lives in `stepper-spec.js`, so validate checks the same resolved states the browser draws, including the id checks (the PoC already rejects missing marks, pointers and children).
   - The side panel (`lists`, `vars`) is one helper the three new kinds call. `array` keeps its own vars line.
   - The one real risk is a stale `mark` carried by mistake (see Risks).
4. **Size limits at 375 px.** I mocked all three at their caps in Chromium. The stage is 343 px wide. Shots: [light](https://share.tailf4707c.ts.net/2026-11-28/card18-tree-stepper/375-limits-light.png) · [dark](https://share.tailf4707c.ts.net/2026-11-28/card18-tree-stepper/375-limits-dark.png).

   | at the cap | value text | smallest text | verdict |
   |---|---|---|---|
   | tree, 15 nodes (4 levels) | 9.8 px | 8.4 px (pointer) | **OK, the hard cap.** A 5th level halves it. |
   | tree, 15 nodes + array strip, PoC layout | 7.9 px | 5.8 px | **too small.** The strip must not set the width. |
   | strip alone, 15 cells (= today's `array` kind) | 6.8 px | 5.0 px | too small. Wrap the strip at 8 cells per row, or use 32 px cells. |
   | graph, 10 nodes / 14 directed weighted edges on the 5×4 author grid | 12.1 px | 9.5 px (weights) | **OK.** Weights on chips stay readable. |
   | grid, 7×7 cells + heads (edit distance) | 15 px (no scaling) | 11 px (heads) | **OK.** It fits without shrinking. |

   No horizontal scroll at 375 px. Side finding: the existing **`array` kind** has the same problem. content-format says "≤ ~14 cells fit comfortably", but 14–15 cells render at ~7 px on a phone. The current lessons use 7–8 cells, so nothing is broken today. The doc line should say ≤ 10, or the array should wrap.
5. **Cost and parallel work.** See the Effort section. In short: the `array` kind can't serve as a measured baseline, because it came in as part of the 142-file restart commit (`f4173a3`) and only its size is known: ~50 renderer lines, 9 CSS lines, 1 validate line. The measured baseline is this card's tree PoC: 347 lines in 7 files, written in about half of one session. **Graph and grid can run in parallel** if the tree card first splits `stepper.js` into one file per kind (`widgets/stepper/{mount,shared,queue,chain,timeline,array,tree}.js`). That is a mechanical move, ~0.25 session, and smoke proves the old kinds unchanged. After it, each kind card touches its own file, a one-line `RENDERERS` entry, a one-line `STEPPER_KINDS` entry, its own appended CSS block and its own content-format row. The conflicts left are one-line appends.

   Confirmed against educator.md, and all three fit the shapes above:
   - rotations as before/after steps (the PoC lays out a rotated step on its own, with a test);
   - weights on directed edges (in the mock);
   - no 3-D DP.

## PoC: `kind=tree` (lab clone, not merged)

Clone: `~/lab/tutor-agent/18/clone`. It adds 347 lines over 7 files: the renderer is ~150 lines in `stepper.js`, plus the validator, smoke, a fixture page and 7 tests. The fixture `fx2` holds three steppers: a heap sift-up with 8 steps and the array strip, a BST insert (binary node form), and a trie (n-ary, with edge labels).

Screenshots (tailnet):
- Heap sift-up, dark, 1100 px: [push](https://share.tailf4707c.ts.net/2026-11-28/card18-tree-stepper/1100-dark-02-step2.png) · [compare with parent](https://share.tailf4707c.ts.net/2026-11-28/card18-tree-stepper/1100-dark-02-step3.png) · [swap](https://share.tailf4707c.ts.net/2026-11-28/card18-tree-stepper/1100-dark-02-step4.png) · [done](https://share.tailf4707c.ts.net/2026-11-28/card18-tree-stepper/1100-dark-02-step8.png) · [light](https://share.tailf4707c.ts.net/2026-11-28/card18-tree-stepper/1100-light-02-step8.png)
- Phone, 390 px: [light](https://share.tailf4707c.ts.net/2026-11-28/card18-tree-stepper/390-light-02-step8.png) · [dark](https://share.tailf4707c.ts.net/2026-11-28/card18-tree-stepper/390-dark-02-step8.png) · [trie](https://share.tailf4707c.ts.net/2026-11-28/card18-tree-stepper/390-dark-04-step2.png)
- BST insert of 7: [before](https://share.tailf4707c.ts.net/2026-11-28/card18-tree-stepper/1100-light-03-step1.png) and [after](https://share.tailf4707c.ts.net/2026-11-28/card18-tree-stepper/1100-light-03-step4.png). The other nodes keep their x (measured: 8@269, 3@119, 6@169, 10@319, 14@369 at both steps).

Measured in Playwright Chromium 1255, fixture page, `poc/look.mjs` and `poc/bst.mjs`:

| what | result |
|---|---|
| added code, minified + gzip | **1.8 KB** (dagre would be 14 KB, cytoscape 118 KB, elkjs 429 KB) |
| render one step (8-node heap + strip, 200 runs) | 0.3–0.5 ms |
| console errors, horizontal scroll at 390 px | none; scrollWidth 390 |
| `npm run check`, everything | clean, 63 s |
| `npm test` | 192/193. The one failure is `fixtures-build.test.mjs`, which asserts exactly 1 fixture page and `fx2` is the second. A one-line fix in the real card. |
| validate, negative test (broken tree appended to d1b) | 3 errors as expected: orphan cell, unknown child, pointer to a missing node |

Value-text size at 390 px by tree size. This is the rendered font, derived from the text box heights:

| full tree | tree only | with array strip |
|---|---|---|
| 7 nodes (3 levels) | 14 px | 14 px |
| 15 nodes (4 levels) | 10 px | **~8 px** |
| 31 nodes (5 levels) | ~7 px | ~7 px |

This confirms the educator's limit of ≤ 15 nodes / 4 levels. One new finding: with 15 nodes the **array strip** becomes the widest part and shrinks everything. The real card should draw the strip as its own row (its own SVG, or wrapping onto two lines below ~10 cells) so it doesn't set the tree's width.

## Shape per kind

All three keep today's envelope: `{ code?, steps: [{ label, note, line, state }] }`, Back/Next/Play, pop on change, done at the last step.

**Shared base (ships with tree), as the educator proposed:**
- **Carry-over.** Each step's state merges over the previous step's. Plain objects (`badge`, `vars`, graph `nodes`/`edges` states, `lists`) merge key by key, and `null` removes a key. Arrays and values (`mark`, `level`, `cells`, `path`) replace. The widget resolves every step once at mount, so Back is free. This applies **only to the new kinds**: queue/chain/timeline/array lessons keep their current meaning.
- **Side panel.** `lists: { queue: [...] }` drawn as chip rows, plus `vars`.
- **Structure written once.** `graph` sits at spec level. `level`/`nodes`/`cells` carry over until a step changes them.

**`tree`**: the educator's shape, with these changes:
1. `level: [...]` (`null` = hole) and `showArray: true`. My PoC used `cells`/`array`; I'd take the educator's names, because `cells` will mean 2-D in `grid`.
2. `nodes: [{ id, label, parent, side? }]`, as the educator wrote it, not my `children: [l, r]`. `parent` handles forests (union-find) for free, and adding a node is one line. The layout is the same: it builds the child lists from `parent`.
3. A rotation changes parents, so the "lay out all steps together" trick can't hold. The PoC detects that and lays that step out on its own. The nodes move, which is what a rotation should look like. A test covers it.
4. Per the educator's thread reply: any node without a `parent` is a root, so forests are allowed (roots side by side); trie letters go on the node, so the PoC's `edge` labels are dropped; per-node `badge` and the `pruned | end | ghost` styles are in card 1, and `pruned`/`ghost` are shown by a dashed outline, not by colour alone.
5. `mark` and `pointers` accept indices (`level` form) or ids (`nodes` form). The validator rejects ones that don't exist (done in the PoC).

**`graph`**: the educator's shape. Spec level: `graph: { directed, weighted, nodes: [{ id, label, x, y }], edges: [[from, to, w?]] }`. Per step: `nodes: { id: { state, badge } }`, `edges: { "u-v": state }`, `lists`, `vars`. Drawing notes: straight edges, with a curve when both `u→v` and `v→u` exist; the weight sits at the midpoint on a background chip; arrowheads stop at the node's edge. States show by fill **and** outline/label, not by colour alone (the educator's white/grey/black for d5b needs this). No self-loops in v1.

**`grid`** (the educator calls it `grid`, not `table`, and I agree): `cells` 2-D (`""` = not yet filled), `rowHeads`, `colHeads`, `active [r,c]`, `mark`, `deps` (arrows into `active`), `path`, `pointers`, `lists`/`vars`. 1-D DP stays on `array`.

## Layout: author coordinates or computed

| kind | approach | why | cost |
|---|---|---|---|
| tree | computed, hand-rolled (~60 lines) | Trees have one sensible layout. Fixed columns per index make a heap swap read as "values swap, shape stays". In-order columns put a lone right child on the right (BST). Laying out all steps together stops an insert from shifting the tree. | none for the author; the site-builder keeps 60 lines |
| grid | computed | it's a table | none |
| graph | **author `x`,`y`** on a 5×4 grid, circle fallback | Automatic layout of a ≤ 10-node graph is either unstable (force-directed: the picture changes with the data) or a library (dagre 14 KB gzip, layered, good for DAGs but wrong for the warehouse-map graphs in M5). A hand layout reads better and draws the same every time. | the author picks 10 coordinate pairs; the validator rejects two nodes on one spot |

Pouyan prefers plain JS, and nothing here needs more. If d5b's topological-sort pictures ever want an automatic layered layout, dagre is the smallest real option (14 KB gzip, loaded only on pages that use it, like JSXGraph today). That would be its own card.

## How validate and smoke cover them

- **Validate:** `assets/runtime/stepper-spec.js` (pure, like `plot-spec.js`) holds one `<kind>StateErrors(state)` per kind. It runs on the **resolved** steps.
  - tree: exactly one form; no orphan in `level`; parents exist; no cycles; marks and pointers exist.
  - graph: edges and state keys name real nodes; `x`/`y` in range and unique; at most 10 nodes.
  - grid: rectangular; heads match the dimensions; `active`/`mark`/`deps`/`path` in range; at most 7×7 cells plus the heads (an LCS table with its ε row and column fits this).
  - A **warning** when a step resolves to the same state as the one before it (the "one visible change" rule).
- **Error location:** validate reports the HTML line (the negative test said `d1b-binary-search.html:1033`). Running the same check in `build.mjs` gives the author `src/…md:LINE`, which is what the authors' loop reads. Cheap, because the function is shared.
- **Smoke:** today it only clicks Next until the end. The PoC adds a shared `walkSteppers()` that checks every step's SVG for `NaN`/`undefined`, plus a 390 px check that no stepper text renders under 9 px. Fixture smoke no longer insists every fixture page has math. Pageerrors and `.widget-error` were already caught.
- **Fixture page per kind** with the educator's sample sequences (heap, height check, BFS, Dijkstra with stale pops, LCS). They're generated from `lab/18/traces.mjs`, as the educator suggests, so the fixture is also the example authors copy.
- **vitest:** the layout functions are pure and tested without a DOM (7 tests in the PoC: fixed columns, deepest-step sizing, lone right child, insert stability, rotation fallback, validator errors).

## Effort (site-builder sessions; my judgement, scaled from the PoC)

| card | contents | estimate |
|---|---|---|
| 1. `tree` + shared base | split `stepper.js` per kind (~0.25); rename to `level`/`parent`; badge, active, visited and pruned/end/ghost styles; array strip as its own wrapped row; carry-over merge; side panel; `stepper-spec.js`; build-time check; smoke walk; fixture; docs in content-format + widgets.md | **~1.25 sessions** (~400 lines; the PoC is ~40% of it) |
| 2. `graph` | renderer (~120 lines), edge routing for pairs, weights, states, circle fallback, check, fixture, docs | ~0.75 |
| 3. `grid` | renderer (~90 lines), headers, deps arrows, path, phone check at 7×7 + heads, fixture, docs | ~0.5 |

Like the educator, I'd split into these three cards. Once card 1 has split `stepper.js` per kind, cards 2 and 3 can run in parallel; what they share is one-line appends (point 5 above).

## Risks and open points

- The 375 px numbers for graph and grid come from a mock, not a real renderer. The real one should land within ±10%, since it uses the same constants. Smoke's under-9 px check will hold each card to it.
- Carry-over changes how authors read a step. The note "set `mark: []` to clear" will be forgotten, and stale marks are the likely bug. The "same state as before" warning doesn't catch them. If it bites, make `mark`/`active`/`deps` per-step only (not carried). I'd decide that after the first M4 lesson, not now.
- Screen readers get only the step note; the SVG has no text alternative. That's true of every stepper kind today, not new here.
- Side finding, not this card: vitest also picks up `docs/agents/test-engineer/reports/5-artifacts/concepts.test.mjs` (it failed in the clone). That's for the test engineer.
