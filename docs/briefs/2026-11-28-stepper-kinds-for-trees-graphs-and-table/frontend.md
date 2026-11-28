summary: Build all three kinds (tree, graph, grid) as hand-rolled SVG with no library. Tree and grid compute their own layout; graph uses author x/y on a coarse grid, which also matches the educator's answer. The tree PoC (heap sift-up, BST insert, trie) works in a lab clone: 1.8 KB gzip, 0.3–0.5 ms per step, npm run check clean. Rough effort, in site-builder sessions: tree plus the shared base ≈ 1, graph ≈ 0.75, grid ≈ 0.5.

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
4. `mark` and `pointers` accept indices (`level` form) or ids (`nodes` form). The validator rejects ones that don't exist (done in the PoC).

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
| 1. `tree` + shared base | rename to `level`/`parent`; badge, active, visited and pruned/end/ghost styles; array strip as its own row; carry-over merge; side panel; `stepper-spec.js`; build-time check; smoke walk; fixture; docs in content-format + widgets.md | **~1 session** (~400 lines; the PoC is ~40% of it) |
| 2. `graph` | renderer (~120 lines), edge routing for pairs, weights, states, circle fallback, check, fixture, docs | ~0.75 |
| 3. `grid` | renderer (~90 lines), headers, deps arrows, path, phone check at 7×7 + heads, fixture, docs | ~0.5 |

Like the educator, I'd split into these three cards. Cards 2 and 3 both touch `stepper.js` and `styles.css`. Each renderer is a separate function, so a parallel merge is small, but running them one after the other is safer.

## Risks and open points

- The phone numbers are from 8- and 15-node heaps. I haven't checked graph and grid at 390 px; their caps (10 nodes, 7×7) are the educator's judgement.
- Carry-over changes how authors read a step. The note "set `mark: []` to clear" will be forgotten, and stale marks are the likely bug. The "same state as before" warning doesn't catch them. If it bites, make `mark`/`active`/`deps` per-step only (not carried). I'd decide that after the first M4 lesson, not now.
- Screen readers get only the step note; the SVG has no text alternative. That's true of every stepper kind today, not new here.
- Side finding, not this card: vitest also picks up `docs/agents/test-engineer/reports/5-artifacts/concepts.test.mjs` (it failed in the clone). That's for the test engineer.
