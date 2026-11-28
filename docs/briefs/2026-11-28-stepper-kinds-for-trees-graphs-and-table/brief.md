summary: Build three new stepper kinds, all needed for the course's MVP: `tree`, `graph` and `grid`. They are hand-rolled SVG with no library, built as three site-builder cards, tree (with the shared base) → graph → grid, about 2–2.5 sessions in all. The educator and frontend agree on the shapes. A tree PoC already works in a lab clone (1.8 KB gzip, `npm run check` clean).

# Stepper kinds for trees, graphs and tables (#18)

Advisor files: [educator.md](educator.md) (what the lessons need, sample step sequences) · [frontend.md](frontend.md) (shapes, layout, gates, PoC, cost)

## The answer

M4–M6 can't be written with `queue/chain/timeline/array`. `chain` can't show a tree's shape, nothing draws a graph, and `array` is 1-D ([educator.md, "Why the existing kinds aren't enough"](educator.md#why-the-existing-kinds-arent-enough)). Three new kinds, all MVP:

| kind | lessons | structure the author writes | layout | blocks |
|---|---|---|---|---|
| `tree` | 9 (d4a–e, d5c, d6a, d6c) | `level: [5,3,null,…]` (binary/heap, LeetCode notation) **or** `nodes: [{id,label,parent,side?}]` (n-ary, tries, forests, decision trees); `showArray` for heaps | computed, ~60 lines | #25 |
| `graph` | 5 (d5a, b, d, e) | spec-level `graph: {directed, weighted, nodes:[{id,label,x,y}], edges:[[u,v,w?]]}` | **author x/y** on a 5×4 grid, circle fallback | #26 |
| `grid` | 5 (d5a grids, d6a, d6d) | `cells` 2-D, `rowHeads`/`colHeads`, `active`, `deps`, `path` | computed (it's a table) | #26, #27 |

1-D DP stays on `array`. Per-step states and sample sequences are in [educator.md](educator.md#kind-1-tree-must-have-blocks-25). The final names and the 4 small changes are in [frontend.md, "Shape per kind"](frontend.md#shape-per-kind).

**Shared base, built in the tree card** ([educator.md](educator.md#shared-base-do-it-in-the-first-card), [frontend.md](frontend.md#shape-per-kind)):
- **Carry-over:** each step merges over the one before it, so the author writes the structure once and each step lists only what changed. This applies to the new kinds only; existing lessons keep their meaning.
- **Side panel:** `lists` (queue, stack, heap, output order) drawn as chips, plus `vars`.
- **`assets/runtime/stepper-spec.js`:** a pure check per kind, shared by validate, vitest and build. Build gives the author `src/…md:LINE`. It also warns when a step changes nothing.
- **Smoke:** walks every step and fails on NaN/undefined in the SVG, or on text under 9 px at 390 px.

## Evidence

- **Measured** (tree PoC in `~/lab/tutor-agent/18/clone`, [frontend.md, PoC](frontend.md#poc-kindtree-lab-clone-not-merged)):
  - 1.8 KB gzip, against 14 KB for dagre and 118 KB for cytoscape.
  - 0.3–0.5 ms per step, no horizontal scroll at 390 px.
  - `npm run check` clean.
  - Validator negative test: all 3 expected errors.
  - The BST insert keeps the other nodes in place.
  - Screenshots are linked in the file.
- **Phone limit measured for tree:**
  - 15 nodes / 4 levels is the cap: 10 px text, or about 8 px with the array strip.
  - The strip must be its own row so it doesn't shrink the tree. This is new and goes into card 1.
- **Sample traces generated from real code** (`lab/18/traces.mjs`), not written by hand: heap sift-up, BFS, Dijkstra with stale pops, LCS, rotting oranges.
- **Not measured (judgement):**
  - The graph (10 nodes) and grid (7×7) caps at phone width.
  - The effort per card.

## Plan: split into three site-builder cards

The educator and frontend agree on this split ([educator.md](educator.md#split-the-card), [frontend.md, Effort](frontend.md#effort-site-builder-sessions-my-judgement-scaled-from-the-poc)):

| card | contents | estimate |
|---|---|---|
| 1. `tree` + shared base | starts from the PoC: rename to `level`/`parent`, styles (badge, active, visited, pruned/end/ghost), array strip as its own row, carry-over, side panel, `stepper-spec.js`, build-time check, smoke walk, fixture, content-format docs | ~1 session |
| 2. `graph` | renderer, paired-edge curves, weights, states shown by fill **and** outline, circle fallback, check, fixture, docs; phone check at 390 px | ~0.75 |
| 3. `grid` | renderer, heads, deps arrows, path, phone check at 7×7 + heads, fixture, docs; content-format line allowing one row per step once the pattern is shown | ~0.5 |

- Each card ships the renderer, a spec row with an example in `content-format`, a fixture page built from the educator's traces, smoke coverage and vitest for the pure layout.
- **Run graph and grid one after the other, not in parallel.** Both touch `stepper.js` and `styles.css`. The merge would be small, but the time saved is only about half a session.
- Card 1 also fixes `fixtures-build.test.mjs`, which asserts exactly one fixture page.

## Can wait

- "Predict the next step" mode.
- An `intervals` kind (d6b).
- Animated tweening.
- Automatic graph layout. If ever needed, dagre loaded per page, on its own card.
- A Bellman-Ford round table (`grid` covers it).

Workarounds for each are in [educator.md, "Can wait"](educator.md#can-wait-not-mvp).

## Open

- **Carry-over and stale marks.** If an author forgets `mark: []`, an old mark stays on screen, and the "no change" warning doesn't catch it. Frontend suggests making `mark`/`active`/`deps` per-step only if this bites. Decide after the first M4 lesson ([frontend.md, Risks](frontend.md#risks-and-open-points)).
- **Author effort.** Authors should generate long traces with a small script and paste the JSON, rather than hand-write 10 graph steps. Put this in content-format. A `trace` helper is a possible later site feature ([educator.md, Risks](educator.md#risks-and-things-im-unsure-of)).
- **Accessibility.** The SVG has no text alternative; screen readers get only the step note. This is true of every stepper kind today.
- **Side finding, not this card:** vitest also picks up `docs/agents/test-engineer/reports/5-artifacts/concepts.test.mjs`, which needs an exclude. This is for the test engineer or the personal PM.
