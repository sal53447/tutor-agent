summary: Card #18 design: three new stepper kinds (tree, graph, grid) as hand-rolled SVG, built in three shippable phases after a mechanical split of stepper.js per kind; new kinds resolve each step over the previous one, except one-step highlights (mark, active, deps), and share a side panel and a pure stepper-spec.js check run by build, validate and vitest.

# Stepper kinds for trees, graphs and grids (card #18)

Status: for Pouyan's review · 2026-11-29 · branch `stepper-kinds-for-trees-graphs-a`
Input: [brief](../../briefs/2026-11-28-stepper-kinds-for-trees-graphs-and-table/brief.md) · [educator.md](../../briefs/2026-11-28-stepper-kinds-for-trees-graphs-and-table/educator.md) · [frontend.md](../../briefs/2026-11-28-stepper-kinds-for-trees-graphs-and-table/frontend.md) · tree PoC in `~/lab/tutor-agent/18/clone` (fallback: `docs/agents/frontend/reports/18-tree-stepper-kinds.md`)

## Why

Modules M4–M6 (trees, graphs, DP and backtracking) can't be written with today's kinds. `queue`, `chain`, `timeline` and `array` can't show a tree's shape. Nothing draws a graph, and `array` is 1-D. Lessons need 9 trees, 5 graphs and 5 grids. The split cards were never created, so this one build covers all three kinds, in three phases. Each phase ships on its own with `npm run check` clean.

## Goals

- `kind=tree`, `kind=graph` and `kind=grid`, with the shapes the educator and frontend agreed in the brief, readable at 375 px within the caps below.
- A shared base: carry-over between steps, a side panel (`lists`, `vars`), and one pure check per kind used by build (errors point to `src/…md:LINE`), validate and vitest.
- Smoke walks every step of every stepper and catches broken SVG and unreadable text.
- A fixture page per kind built from real traces, so authors also get an example to copy from.
- content-format and site-contract describe the new kinds well enough that `content-author` can write d4a with no help.

## Non-goals

- "Predict the next step" mode, an `intervals` kind, tweened animation, automatic graph layout, a `trace` helper (the brief lists all of these as "can wait").
- A text alternative for stepper SVGs. No stepper kind has one today, and it belongs on its own card.
- Changing how the `array` kind renders. Only its content-format line changes (see Phase 1).
- 3-D DP, edge labels on trie edges, graph self-loops.

## Anti-goals (a failure even if it works)

- **Existing lessons change.** d1a, d1b and d2b must render and behave exactly as before. Carry-over, the side panel and the new checks apply only to `tree`, `graph` and `grid`.
- **A wrong highlight stays on screen.** This is why highlights last one step (decided, see below).
- **A layout library or per-lesson HTML.** Everything is hand-rolled SVG built from the JSON.
- **Nodes jumping between steps** when nothing about them changed (a BST insert must not shift the other nodes).
- **A state shown by colour alone.** Every state also differs by outline, dash or ring, and it works in light and dark mode.

## Constraints

- `scripts/build.mjs` is the only writer of lesson HTML. Runtime code is plain ES modules with no new dependency.
- `styles.css` uses the theme variables (`--card`, `--line`, `--acc`, `--on-acc`, `--ink`, `--dim`, …). Card #13's validate rule bans `border-left` stripes. `prefers-reduced-motion` turns off the pop animation for new classes too.
- The vocabulary changes in one place each: `STEPPER_KINDS` in validate.mjs, the renderer registry, the content-format table, the site-contract widget row.
- Phone caps, hard errors in the check: tree ≤ 15 nodes / 4 levels; graph ≤ 10 nodes / 14 edges; grid ≤ 7×7 cells plus heads. The frontend measured these at 375 px.
- Cost discipline (CLAUDE.md): scripts for anything mechanical, no agent fan-out.

## Approaches

1. **Hand-rolled SVG per kind, after splitting `stepper.js` per kind (picked).** Tree and grid compute their own layout. Graph uses author x/y. The PoC proves the approach: 1.8 KB gzip, 0.3–0.5 ms per step. After the split, each kind lives in its own file, so the phases don't fight over one file.
2. **A layout library** (dagre 14 KB, cytoscape 118 KB gzip). Rejected: trees and grids have one obvious layout, and a hand-placed graph of ≤ 10 nodes reads better and is stable.
3. **Append to the single `stepper.js`.** Rejected: it would pass 600 lines, and graph and grid would conflict on the same file.
4. **Merge the PoC branch as is.** Rejected: it uses the old names (`cells`, `children`, `array`, edge labels) and has no carry-over, side panel or build-time check. Phase 1 reuses its layout maths and smoke walk, not its code.

Pouyan approved approach 1 on 2026-11-29.

## Decided

- **Carry-over, with one-step highlights (Pouyan, 2026-11-29, option B).** For the new kinds, each step's `state` is merged over the previous step's resolved state:
  - Plain objects merge key by key, recursively.
  - Arrays and scalars replace.
  - `null` removes a key, at any depth.
  - **One-step keys** are never carried, so they show only on the step that lists them: `mark`, `active` and `deps`.
  - Everything else carries over: structure (`level`, `nodes`, `cells`, heads), `showArray`, `visited`, `path`, `style`, `badge`, node and edge states, `pointers`, `lists` and `vars`.
- **Names:** `grid`, not `table`. Tree input is `level` (LeetCode level order, `null` = hole) **or** `nodes: [{id, label, parent, side?}]`. Graph structure is at spec level.
- **`array`'s phone limit** (my call): the content-format line becomes "≤ 10 cells" instead of "≤ ~14". The renderer is untouched.
- **Authors generate long traces with a small script and paste the JSON** (my call): a note in content-format, no site helper.

## Shared base (phase 1)

### File layout

`assets/runtime/widgets/stepper.js` becomes a directory. `boot.js` imports `widgets/stepper/index.js`, and `boot.js` stays the only importer.

| file | contents |
|---|---|
| `widgets/stepper/index.js` | `mount()`, controls, keyboard, `RENDERERS` registry (moved unchanged, plus the resolve hook below) |
| `widgets/stepper/svg.js` | `s`, `text`, `box` helpers |
| `widgets/stepper/{queue,chain,timeline,array}.js` | today's renderers, moved byte for byte |
| `widgets/stepper/panel.js` | side panel: `lists` as chip rows, `vars` as one line; returns an SVG group or a separate SVG, the builder's call |
| `widgets/stepper/tree.js` (phase 1), `graph.js` (2), `grid.js` (3) | pure `layout*()` (no DOM, exported for vitest) + `render*()` |
| `assets/runtime/stepper-spec.js` | pure, no DOM, shared by build, validate, vitest and the widget (like `plot-spec.js`) |

The split is its own commit before any new behaviour. It passes the gates as follows: `npm run check` clean, and the d1a/d1b/d2b smoke summary unchanged.

### `stepper-spec.js`

- `MERGING = new Set(["tree", "graph", "grid"])`, `ONE_STEP = ["mark", "active", "deps"]`.
- `resolveSteps(kind, spec) → state[]`: for a kind not in `MERGING`, returns `steps.map(s => s.state || {})` (today's behaviour). Otherwise it applies the merge rule above.
- `stepperErrors(kind, spec) → [{ step, level: "error"|"warn", msg }]`: runs the kind's `*StateErrors(resolvedState, spec)` on every resolved step, plus:
  - a **warn** when a step has the same resolved state (one-step keys included, since a moved `mark` is visible) **and** the same `line` as the previous step. A change to `note` alone doesn't count (my call);
  - an **error** for an unknown top-level state key for that kind, so a typo like `marks` doesn't silently do nothing.
- Per-kind checks are listed in each phase below.

### Where the check runs

- **build.mjs** (`case "stepper"`): runs `stepperErrors`. The first error fails the build as `src/…md:LINE`, where LINE is the block's line plus, if cheap, the step's line in the JSON fence (the builder's call). Warnings print but don't fail.
- **validate.mjs**: adds the new kinds to `STEPPER_KINDS` and reports every error as `E` and every warning as `W` on the rendered lesson pages. Validate doesn't read `fixtures-out/` and won't start to: fixture pages are covered by the build check and by vitest (my call).
- **vitest**: the same functions on good and bad specs.

### Widget

`mount()` computes `states = resolveSteps(kind, spec)` once. `go(i)` calls `render(states[i], states[i-1] || {}, ctx)`, where `ctx = { states, spec }`. `ctx.states` lets a renderer size itself for the largest step, so the drawing doesn't resize or jump. `ctx.spec.graph` carries the graph structure. Back, Play and Restart work as today. The old kinds ignore `ctx`.

### Side panel

`lists: { name: [items] }` draws one labelled row of chips per list, in key order. An item new since the previous step gets the `new` pop. An empty list draws its label with "empty", so "the queue is empty" is visible. `vars` draws one `k = v` line, as `array` does. The panel goes below the structure, wraps at phone width, and is used by all three new kinds. `array` keeps its own vars line.

### Smoke

- One `walkSteppers()` used by both lesson and fixture runs. It replaces today's Next loop. At every step it fails on `NaN` or `undefined` in the stage SVG's **attribute values** (coordinates, sizes, transforms), not in its text, because a JS lesson can rightly show `undefined` as a value (my call). Then it clicks Next until `.done`.
- At 390 px, on fixture pages only: fail when any `.st-svg` text renders under 9 px tall. Lessons are left out so the `array` kind's existing limit doesn't fail a lesson.
- The fixture run stops requiring math on every fixture page. Only a page that contains math is checked for KaTeX (the PoC does this).
- `tests/fixtures-build.test.mjs` asserts the number of `.md` files in `tests/fixtures/pages/` instead of `1`.

## Phase 1: `tree`

**Author shape** (`::: stepper #NN kind=tree`):

| key | carried | meaning |
|---|---|---|
| `level` | yes | binary tree in **LeetCode level order**: only non-null nodes get child slots, `null` = missing child, trailing nulls optional. For a complete tree (a heap) this is exactly the backing array. Exactly one of `level` / `nodes`. |
| `nodes` | yes | `[{ id, label, parent?, side? }]`. A node without `parent` is a root; several roots = a forest, drawn side by side in list order. Children are drawn in list order. `side: "L"\|"R"` places a lone child of a binary node. |
| `showArray` | yes | `level` form only: the backing array as a strip under the tree, with the same `mark`s and `pointers`. |
| `visited` | yes | `[key]`: nodes already visited (traversals). |
| `style` | yes | `{ key: "pruned"\|"end"\|"ghost" }`: pruned branch, end of word (trie), ghost (a subtree not computed). |
| `badge` | yes | `{ key: text }`: a return value, height, `memo`, count. |
| `pointers` | yes | `{ name: key }`: `cur`, `i`, `p`. |
| `lists`, `vars` | yes | the side panel. |
| `mark` | one step | `[key]`: highlighted this step. |
| `active` | one step | `key`: the current node. |

A *key* is an index in the `level` form and an `id` in the `nodes` form.

**Layout** (pure `layoutTree(state, ctx)`, ported from the PoC and renamed):
- `level` form: the array is parsed with LeetCode's rule (the brief's choice: the learner meets this notation in every interview problem). Each node then gets its heap position (root 0, children 2p+1 and 2p+2 of its position *p*) and a fixed column from it, sized for the deepest tree across all resolved steps. A heap swap reads as "values swap, shape stays", and a degenerate BST (d4c) fits: `[1,null,2,null,3,null,4]` is 4 levels. The PoC used heap indexing on the raw array; that agrees with LeetCode only for complete trees, so the parser is new. Keys (`mark`, `pointers`, …) are indices into the author's `level` array, so in a heap they are the array indices the code uses.
- `nodes` form: child lists are built from `parent`. A node with any child that has a `side` is laid out as binary, in in-order columns, so a lone right child sits on the right. Other nodes centre over their children.
- Positions are computed once per **run**: a maximal stretch of consecutive steps whose union of parent links is still a tree. Within a run an insert doesn't move the other nodes, and a deleted node leaves its gap. A step that changes a node's parent (a rotation, a delete that splices a node up) starts a new run with its own layout, and the steps after it stay stable again. That is the "before/after" rotation (my call; it settles the PoC's open fallback).
- **Array strip:** its own row under the tree, with cells of at least 32 px, wrapping at 8 cells per row, so it never sets the tree's width. This fixes the PoC's ~7 px text at 15 nodes.

**Looks** (exact styling is the builder's call, within the anti-goals): `mark` filled accent · `active` heavy outline · `visited` tinted fill plus a thicker outline · `pruned` dashed outline, dimmed · `ghost` dashed outline, faded label · `end` double ring · a badge as small text to the lower right of the node · pointers as labels to the upper right, stacking. Changed labels and new nodes pop.

**`treeStateErrors`:** exactly one of `level`/`nodes`; ≤ 15 nodes and ≤ 4 levels (counted on the parsed tree, not the array length); `level`: no entries left over after the last slot LeetCode's rule can fill; `nodes`: ids unique, every `parent` exists, no cycles, `side` only `L`/`R` with at most one child per side; `showArray` only with `level`; every key in `mark`, `active`, `visited`, `style`, `badge` and `pointers` exists; `style` values from the list.

**Fixture `fx2-tree.md`** (from `~/lab/tutor-agent/18/traces.mjs`, extended where needed): heap push with `showArray` (7 steps), d4b height-balanced check with badges and an early exit, a BST insert (nodes form, no jumps), a small trie with `end`, a 2-root union-find forest, and a short fib memo tree with `pruned`/`ghost` and a `lists.stack` call stack.

**Docs:** content-format gets the carry-over rule (with "`mark`, `active`, `deps` last one step; restate them"), the `tree` row and one example, the `array` "≤ 10 cells" line and the trace-script note. site-contract gets the new file layout, `stepper-spec.js` and the widget row.

**Tests:** `tests/stepper-spec.test.mjs` (merge rule, one-step keys, `null` removal, old kinds untouched, each tree error, the no-change warning); `tests/stepper-tree.test.mjs` (LeetCode parsing incl. a sparse tree and the degenerate chain, fixed columns, sizing over all steps, lone right child, insert stability, an insert-then-rotate trace that starts a new run, forest roots, strip wrap).

**Done when:** `npm run check` clean (CHROME as in CLAUDE.md), `npm test` green, fx2 at 375 px has no text under 9 px and no horizontal scroll, and d1a/d1b/d2b are unchanged.

## Phase 2: `graph`

**Spec level** (once per stepper): `graph: { directed, weighted, nodes: [{ id, label, x?, y? }], edges: [[from, to, w?]] }`. `x` is 0–4 and `y` is 0–3 on a coarse grid. If no node has x/y, the nodes go on a circle. Mixing placed and unplaced nodes is an error.

**Per step:**

| key | carried | meaning |
|---|---|---|
| `nodes` | yes | `{ id: { state?, badge? } }`; states `idle \| frontier \| current \| done`, or `white \| grey \| black` (drawn as idle / frontier / done) |
| `edges` | yes | `{ "u-v": tree \| relaxed \| rejected \| chosen \| back }`; for an undirected graph `"u-v"` and `"v-u"` name the same edge |
| `lists`, `vars` | yes | side panel (`queue`, `stack`, `heap` as `A:3`, `order`) |
| `mark` | one step | `[id]` |
| `active` | one step | `id` (for a highlight that isn't a state change) |

`nodes` merges per node, so `{ A: { badge: "3" } }` keeps A's state.

**Drawing:** straight edges, curved when both `u→v` and `v→u` exist; arrowheads stop at the node's rim; the weight on a background chip at the edge's midpoint; the badge beside the node. Each node state differs by fill **and** outline (dash, weight or ring), and each edge state by colour **and** dash or weight.

**`graphStateErrors`:** ≤ 10 nodes and ≤ 14 edges; ids unique; edges name real nodes, no self-loops, no duplicate edges; `w` present on every edge iff `weighted`; x/y in range and no two nodes on one spot; every key in `nodes`, `edges`, `mark`, `active` exists; state values from the lists.

**Fixture `fx3-graph.md`:** BFS visited-on-push (7 steps, with a queue), Dijkstra with two stale pops (heap list, weighted directed), Kahn's topo sort ending in a cycle (in-degree badges, `order` list), and one graph with no x/y (circle fallback).

**Docs and tests:** the content-format row and example; `tests/stepper-graph.test.mjs` (pair curves, rim clipping, circle fallback, each error).

**Done when:** as phase 1, for fx3.

## Phase 3: `grid`

**Per step:**

| key | carried | meaning |
|---|---|---|
| `cells` | yes | 2-D array, rectangular; `""` = not filled yet |
| `rowHeads`, `colHeads` | yes | header labels (string chars, `ε` for the empty prefix, item weights) |
| `visited` | yes | `[[r,c]]`: shaded cells (BFS waves, settled cells) |
| `path` | yes | `[[r,c]]`: a traceback or word-search path, drawn as a connected line through cell centres |
| `style` | yes | `{ "r,c": "pruned" \| "ghost" }` (a backtracked N-queens cell) |
| `rowPtr`, `colPtr` | yes | `{ name: index }`: pointers on the row / column heads (`i`, `j`) |
| `lists`, `vars` | yes | side panel |
| `active` | one step | `[r,c]`: the cell being computed |
| `mark` | one step | `[[r,c]]`: attacked cells, compared cells |
| `deps` | one step | `[[r,c]]`: arrows from these cells into `active` (the transition) |

**Drawing:** a table of square cells with heads, no scaling up to 7×7; changed cells pop; `deps` as short arrows into `active`; each style differs by more than colour.

**`gridStateErrors`:** `cells` rectangular, ≤ 7×7; heads match the dimensions; every `[r,c]` in range; `deps` needs `active`; `style` keys well-formed `"r,c"`.

**Granularity rule** (content-format): a grid may fill one row per step once the first 2–3 cells have shown the pattern one cell at a time. The no-change warning still applies.

**Fixture `fx4-grid.md`:** LCS of `ABCB` vs `BDCB` with deps and a traceback path (about 10 steps), rotting oranges by wave, and N-queens n=4 with a backtrack.

**Docs and tests:** the content-format row, example and granularity line; `tests/stepper-grid.test.mjs`.

**Done when:** as phase 1, for fx4.

## Left to the builder

- Exact sizes, colours and dash patterns, within the anti-goals and the 9 px smoke check.
- Whether the side panel is part of the stage SVG or a sibling SVG/HTML element. It must not set the structure's width.
- Whether build errors give the step's own line inside the JSON fence or the block's line plus "step N".
- Test file names and how traces are generated for the fixtures. They must come from running code, not be written by hand.
- Commit granularity inside a phase. The split is its own commit, and each phase ends with the gates clean.

## Open, decide later

- **Stale `pointers`/`style`/`visited`.** These carry over by design. If authors trip on them in M4, revisit after the first M4 lesson.
- **Accessibility** of stepper SVGs across all kinds: its own card.
