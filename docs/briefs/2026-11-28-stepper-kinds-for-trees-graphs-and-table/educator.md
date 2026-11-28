summary: M4–M6 need 3 new stepper kinds, all must-have: `tree` (binary, n-ary and forests, with an optional array strip for heaps), `graph` (authors place the nodes, steps mark nodes and edges, with side lists for queue/heap/order), and `grid` (2-D cells for DP tables AND grid BFS/word search/N-queens). 1-D DP stays on `array`. Split into 3 cards in the order tree → graph → grid. A shared base goes in the tree card: a side panel for lists and vars, and a structure written once per stepper. "Predict the next step" and an intervals kind can wait.

# Stepper kinds for trees, graphs and tables (#18), educator

## The question

What must M4–M6 (cards #25–#27, the outline as revised by #17) show step by step that `queue/chain/timeline/array` can't? For each new kind: which lessons, what states and moves, and sample step sequences. Which kinds are MVP, and should this card be split?

## Why the existing kinds aren't enough

Checked in `assets/runtime/widgets/stepper.js`:
- `chain` stacks nodes in columns of 4 and draws straight or curved arrows between boxes. It has no parent→child layout and no left/right side, so it can't show the *shape* of a tree. A balanced tree and a degenerate one look the same in it, and that difference is the whole point of d4c.
- Nothing draws a graph. A graph needs nodes placed in 2-D and edges that can carry a state (tree edge, relaxed, rejected).
- `array` is 1-D. A DP table, a grid of islands and a chess board all need rows × columns with headers.
- Every renderer redraws the whole `state` each step. That's fine for arrays, but for a graph the author would have to repeat the whole edge list on every step. I measured a 7-step BFS: 1.5× the JSON, and growing with the step count. Each repeat is another chance for a typo that silently changes the graph. **The structure should be written once per stepper.**

## Which lessons need what

| lesson | tree | graph | grid | array is enough |
|---|---|---|---|---|
| d4a traversals | ✔ visit order, call stack, level-order queue | | | |
| d4b tree recursion | ✔ return value shown on each node (post-order) | | | |
| d4c BST | ✔ insert/delete, degenerate chain, one rotation | | | |
| d4d heaps | ✔ **tree and its backing array together**, sift-up/down | | | |
| d4e tries | ✔ n-ary, end-of-word marks, active path | | (word search: grid) | |
| d5a BFS, grids | | ✔ frontier, visited, dist | ✔ islands, multi-source BFS waves | |
| d5b DFS / topo | | ✔ white/grey/black, in-degree, output order | | |
| d5c union-find | ✔ forest of parent pointers + parent array | | | |
| d5d Dijkstra (+k stops) | | ✔ dist badges, relax/reject, heap contents | (k-stops rounds: grid, optional) | |
| d5e MST (optional) | | ✔ edges accepted/rejected, components | | |
| d6a backtracking | ✔ decision tree grows, pruned branches | | ✔ N-queens, word search path | |
| d6b greedy/intervals | | | | (intervals: see "can wait") |
| d6c DP I | ✔ memo recursion tree with repeated calls marked | | | ✔ dp[] fill with `i` and `mark:[i-1,i-2]` |
| d6d DP II | | | ✔ table fill, dependency arrows, traceback path | |

So: tree is used by 9 lessons, grid by 5, graph by 5. All three are needed before their module can be written.

## Kind 1: `tree` (must-have, blocks #25)

**Structure, two input forms** (the renderer works out the layout; ≤ 15 nodes, 4 levels):
- `level: [5,3,8,1,4,null,9]`: a binary tree in level order with `null` holes. This is LeetCode's own notation, so the learner meets it again in every interview problem. It is also a heap's backing array as is.
- `nodes: [{id, label, parent, side?}]`: n-ary trees, tries, recursion/decision trees and union-find forests (several roots). Children are drawn in the order listed. `side: "L"|"R"` places a lone child in a binary tree.

**Per-step state:** `level` or `nodes` (only when values or shape change: swaps, inserts, deletes) · `mark` (ids or indices) · `active` (current node) · `visited` · `badge` `{id: text}` (a return value, height, count, `memo hit`) · `node` styles `pruned | end | ghost` · `pointers` `{name: id}` (`cur`, `i`, `p`) · `showArray: true` draws the level-order array under the tree, with the same marks and pointers on both · the shared side panel (`lists`, `vars`).

**Moves to animate:** value swap (heap), node added/removed (BST insert/delete, trie insert, decision tree growing), subtree moves (rotation: just redraw before/after, two steps), badge appears (return value), a mark moving down a path.

**Sample sequences** (heap generated in node, `lab/18/traces.mjs`):
1. *d4d, push 2 into the min-heap `[3,5,4,9,8,7]`*: Before push → Append at end (`mark:[6]`, `i=6`) → Compare with parent (`mark:[6,2]`, 2 < 4) → Swap up (`level` becomes `[3,5,2,9,8,7,4]`, `i=2`) → Compare with parent (`mark:[2,0]`, 2 < 3) → Swap up (`[2,5,3,9,8,7,4]`, `i=0`) → Heap again. 7 steps, `showArray:true`, so the learner sees that `(i-1)>>1` *is* "go to the parent".
2. *d4b, height-balanced check on `[1,2,3,4,null,null,null,5]`*: post-order, and each step badges one node with its returned height: leaf 5 → `1`; 4 → `2`; 2 → `3` with left 2 / right 0 → `mark` it red, "returns −1, unbalanced"; then the −1 moves up to the root without visiting 3. This shows "return what the parent needs" plus the early exit.
3. *d6c, fib(5) memo tree*: the call tree grows left-first. The second `fib(3)` and `fib(2)` calls get `badge:"memo"` and style `pruned`, and their subtrees never appear. Then the same tree without memo, for contrast (two steppers, or a final step that shows the ghost subtrees).

## Kind 2: `graph` (must-have, blocks #26)

**Structure, written once:** `graph: { directed, weighted, nodes: [{id, label, x, y}], edges: [[from, to, w?]] }`. **The author places the nodes** on a small coarse grid (x 0–4, y 0–3). Automatic layout of arbitrary graphs is a research problem. With ≤ 10 nodes a hand layout reads better and draws the same every time. A circle layout is the fallback when no `x/y` is given.

**Per-step state:** `nodes` `{id: {state, badge}}`, with state `idle | frontier | current | done`, or `white | grey | black` for d5b (shown by colour *and* outline/label, not colour alone) · `badge` for dist, in-degree, discovery time · `edges` `{"u-v": tree | relaxed | rejected | chosen | back}` (a cycle shows as a back edge) · side panel `lists`: `queue`, `stack`, `heap` (as `node:dist`), `order` (topo output).

**Moves:** a node changes state, a badge value changes (∞ → 4 → 3), an edge state changes, items enter and leave a side list.

**Sample sequences** (generated in node):
1. *d5a BFS from A, edges A→B, A→C, B→D, C→D, C→E, D→F, E→F, marking visited on push*: Start at A (queue [A]) → Pop A, push B,C (tree edges A-B, A-C, badges 1) → Pop B, push D → Pop C, push E (C-D is *not* a tree edge: D is already visited) → Pop D, push F → Pop E (F already seen) → Pop F. 7 steps. This is exactly the step where #6's AI bug (marking visited on pop) would put D in the queue twice, so one predict/fix exercise can sit next to it.
2. *d5d Dijkstra, S→A 4, S→B 1, B→A 2, B→C 5, A→C 1*: Init (S 0, rest ∞, heap S:0) → Settle S (A=4, B=1) → Settle B=1 (relax B-A: A 4→3, C=6) → Settle A=3 (relax A-C: C 6→4) → **Pop stale A:4, skip** → Settle C=4 → Pop stale C:6. Final S0 A3 B1 C4. Two stale pops come up naturally, and that is the lazy-deletion idea JS learners need, because their heap has no decrease-key.
3. *d5b Kahn's topo sort on a 6-node build graph*: badges = in-degree, queue = nodes with in-degree 0, each pop sends the node to `order` and lowers the neighbours' badges. The last step: two nodes are left with badge 1 and an empty queue, i.e. a cycle.

## Kind 3: `grid` (must-have, blocks #26 d5a and #27)

One kind serves **DP tables and grid-shaped graphs**, because both are "cells in rows and columns with marks". It is the same widget for islands, rotting oranges, word search, N-queens, the adjacency matrix in d5a, and LCS/edit distance/knapsack.

**Per-step state:** `cells` 2-D (values, `""` = not yet filled) · `rowHeads` / `colHeads` (the string's characters for LCS, `ε` for the empty prefix; item weights for knapsack) · `mark` `[[r,c]…]` · `active` `[r,c]` · `deps` `[[r,c]…]`: arrows from the cells the active cell reads (the transition made visible) · `path` (traceback, or the word-search path) · `pointers` on rows/cols (`i`, `j`) · side panel.

**Moves:** a cell fills, dependency arrows appear, a path draws, cells shade by BFS wave.

**Sample sequences** (generated in node):
1. *d6d LCS of `ABCB` (rows) vs `BDCB` (columns)*: row 0 and column 0 are zeros → cell (1,1) A vs B: no match, `deps` up and left, max = 0 → cell (2,1) B vs B: match, `deps` diagonal, 0+1 = 1 → … → (4,4) = 3. Then traceback along `path` (4,4) → (3,3) → (2,2) → (2,1) reads "BCB". **Granularity:** a 5×5 table is 16 cells, too many for "one change per step". Write the first 2–3 cells one at a time (one match, one mismatch), then one step per row, then the traceback. About 10 steps.
2. *d5a rotting oranges `[[2,1,1],[1,1,0],[0,1,1]]`*: step 0 shows the rotten source; each step is one BFS wave, its cells shaded with the minute as a badge; 4 waves → answer 4. Multi-source is the same with two `2`s (they start together).
3. *d6a N-queens n=4*: place a queen in each row, mark the cells it attacks, dead end in row 2 → backtrack (the queen is removed and the cell gets the `pruned` mark) → solution. The decision tree for the same search goes in a `tree` stepper beside it. It is worth showing both once: the grid is the state, the tree is the search.

## Shared base (do it in the first card)

- **Side panel:** `lists: {name: [items]}` drawn as rows of chips (queue, stack, heap, output order), plus `vars`, as in `array`. Graph needs it (queue/heap) and so do tree (call stack, traversal output) and grid (BFS queue).
- **Structure written once:** `graph` at spec level; `level`/`nodes`/`cells` carried over from the previous step when a step leaves them out. The renderer merges the step state over the previous one, so a step lists only what changed. This also makes "one visible change per step" easy to check.
- **The validator** checks that every id in `mark`/`edges`/`badge` exists in the structure. That's cheap, and it catches the typos that repeating the structure would have caused.
- **Size and readability:** tree ≤ 15 nodes, graph ≤ 10 nodes / ~14 edges, grid ≤ 7×7. Readable at phone width. States not shown by colour alone.

## Can wait (not MVP)

| item | why it can wait | workaround meanwhile |
|---|---|---|
| "Predict the next step" mode (the learner clicks the next frontier/node before Next) | real active recall, but it is a new interaction with its own grading | `kind=predict` on a traversal's `console.log` order, or an mcq "which nodes are in the queue after step 3?" |
| `intervals` kind (bars on a number line, d6b) | one lesson; greedy proofs live in exercises | a `diagram`, or `timeline` with one lane per room |
| Animated tweening (nodes sliding during a swap or rotation) | nice, but redraw + `new` highlight already shows the change | before/after steps |
| Automatic graph layout | authors place ≤ 10 nodes better | `x/y` per node, circle fallback |
| Bellman-Ford round table for k-stops | one variant in d5d | `grid` (rounds × nodes) already covers it |

## Split the card?

**Yes: one card per kind, in this order:**
1. **`tree` + the shared base** (side panel, merging over the previous step, validator id checks). Blocks #25. It is the biggest, because of the two input forms and the array strip.
2. **`graph`.** Blocks #26.
3. **`grid`.** Blocks #26 (d5a grids) and #27.

Each card ships: the renderer, the spec row in `content-format` (state table + one example), a fixture page in `tests/fixtures/pages` that holds the sample sequences above (written from `lab/18/traces.mjs` output, not by hand), smoke coverage, and a unit test of the pure render function. Cards 2 and 3 are independent of each other once card 1's base exists, so they can run in parallel if the PM wants (both touch `stepper.js` and `styles.css`, so they need to agree on who goes first or have a short merge).

Cost: my judgement is that each card is about one site-builder session the size of the array kind's (the `array` renderer is ~60 lines). Tree is ~1.5× that. I didn't measure it.

## Risks and things I'm unsure of

- **Author effort.** Hand-writing 10 graph steps is where wrong steps come from. Recommend that authors *generate* the trace with a small script (as I did) and paste the JSON. The content-format rule "every step follows from the code" is easiest to keep that way. A `trace` helper is a possible later site feature, not MVP.
- **Step count.** 2-D DP doesn't fit "6–12 steps, one change each". The content-format spec needs a line that allows one row per step in a grid once the pattern is shown.
- The layout limits (15/10/7×7) are judgement, not measured on a phone. Site-builder should check them in smoke at 375 px.
- I didn't build a renderer prototype. The shapes above are checked against real algorithm traces, not against drawing code.
