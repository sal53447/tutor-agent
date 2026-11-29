# Widget specs

The runtime lives in `assets/runtime/widgets/`. This file documents the JSON each widget receives
(build.mjs copies it from the source's ```json fence, or assembles it from the exercise fences).
New widget or kind → follow the six-step checklist in `../SKILL.md`.

## Label row and chips

`build.mjs` renders `<div class="block-label"><span class="block-label-text">Block N · name</span><span class="block-chips"></span></div>` as the first child of every non-concept block. Widgets add chips to `.block-chips` (via `blockChips(block)`): exercise `kind` and status ("Not yet" | "✗ N tries" | "✓ Passed"), playground "Runs in the page", and "express (simulated)" in express mode. Widgets never create their own label row.

## stepper (`widgets/stepper/`)

```json
{ "code": "optional source shown above the stage", "steps": [ { "label": "…", "note": "html", "line": 2, "state": { … } } ] }
```

Controls: Back / Next / Play / ↺, arrow keys. Items that are new compared with the previous step get a pop animation, so **make each step a single visible change**. Reaching the last step marks the block done.

### kind=queue — the event loop (JS/TS, also "how does React batch", "when do Express handlers run")

```json
"state": {
  "stack":   ["main()", "fn()"],             // call stack, bottom → top
  "pending": ["timer 0ms → log(\"2\")"],     // host side: timers, I/O, fetch in flight
  "micro":   ["log(\"3\")"],                 // microtask queue, FIFO
  "macro":   ["log(\"2\")"],                 // macrotask queue, FIFO
  "output":  ["1", "4"]                      // console so far
}
```

Use `line` to highlight the source line being executed.

### kind=chain — linked structures (prototype chain, scope chain, component tree, middleware stack, module graph)

```json
"state": {
  "nodes": [
    { "id": "obj",   "label": "dog",              "fields": ["name: \"Rex\""] },
    { "id": "proto", "label": "Dog.prototype",    "fields": ["bark()"] },
    { "id": "oproto","label": "Object.prototype", "fields": ["toString()", "hasOwnProperty()"] },
    { "id": "null",  "label": "null" }
  ],
  "edges": [["obj", "proto", "[[Prototype]]"], ["proto", "oproto", "[[Prototype]]"], ["oproto", "null"]],
  "active": ["proto"]                        // highlighted nodes (e.g. where lookup currently is)
}
```

Nodes lay out top-to-bottom, wrapping into a new column after 4. Vary `active` per step to animate a lookup; add nodes per step to animate construction.

### kind=timeline — phases across lanes (request lifecycle, SSR → hydration, render → commit → effects, build pipeline)

```json
"state": {
  "lanes": [
    { "name": "Server",  "items": [{ "label": "match route", "state": "done" }, { "label": "render RSC", "state": "active" }, { "label": "stream HTML", "state": "idle" }] },
    { "name": "Network", "items": [{ "label": "HTML", "state": "idle" }, { "label": "RSC payload", "state": "idle" }] },
    { "name": "Client",  "items": [{ "label": "paint", "state": "idle" }, { "label": "hydrate", "state": "idle" }] }
  ]
}
```

`state`: `idle` | `active` | `done`. Keep the same items across steps and advance their states; that's what makes it read as time passing.

### kind=array — indexed sequences (binary search, two pointers, sliding window, sorting, prefix sums)

```json
"state": {
  "cells":    [2, 5, 8, 12, 16, 23, 38],     // values, any JSON scalar; ≤ 10 stay readable on a phone
  "pointers": { "lo": 0, "mid": 3, "hi": 7 }, // named indices above the cells; same index → stacked; index = cells.length draws a dashed past-the-end slot
  "window":   [0, 6],                         // inclusive; cells outside are dimmed (default: all); hi < lo (e.g. [4, 3]) = empty
  "mark":     [5],                            // highlighted indices (found, swapped, current)
  "vars":     { "target": 23, "comparisons": 1 }  // shown as a line under the array
}
```

A cell whose value changed vs the previous step pops; so does a pointer that moved.

### Carry-over (kinds `tree`, `graph`, `grid`)

For these kinds (`MERGING` in `runtime/stepper-spec.js`) a step's `state` lists only what changed. `resolveSteps` merges it onto the previous resolved state: plain objects merge key by key, recursively; arrays and scalars replace; `null` removes a key at any depth. `mark`, `active` and `deps` last one step and are never carried. The older kinds above get each step's `state` as written. Unknown state keys are build errors; a step whose resolved state and `line` equal the previous step's is a warning.

### kind=tree — binary trees, heaps, BSTs, tries, forests, recursion trees

```json
"state": {
  "level":     [3, 5, 4, 9, 8, 7, 2],        // LeetCode level order (null = missing child); key = index in this array
  "nodes":     [{ "id": "5", "label": 5 }, { "id": "3", "label": 3, "parent": "5", "side": "L" }],  // or this form; key = id
  "showArray": true,                          // level form only: the backing array as a strip under the tree
  "visited":   ["3"],                         // tinted fill + thicker outline
  "style":     { "7": "pruned" },             // pruned | end (double ring) | ghost (dashed, faded)
  "badge":     { "3": "2" },                  // small text lower right of the node
  "pointers":  { "i": 6 },                    // labels upper right of the node (and over the strip cell), stacking
  "lists":     { "stack": ["fib(4)"] },       // side panel: one chip row per list ("empty" when [])
  "vars":      { "x": 2 },                    // side panel: one k = v line
  "mark":      [6],                           // one step: filled accent
  "active":    "6"                            // one step: heavy outline
}
```

Exactly one of `level` / `nodes`. In the `nodes` form a node without `parent` is a root (several roots = a forest, side by side in list order); children draw in list order; a node with any `side` child lays out binary in in-order columns. Caps: ≤ 15 nodes, ≤ 4 levels per step. `treeStateErrors` also checks leftover `level` values, unique ids, known parents, no cycles, one child per side, `showArray` only with `level`, and that every key in `mark`, `active`, `visited`, `style`, `badge`, `pointers` exists.

Layout (`layoutTree`): level form uses heap positions, sized for the deepest step; nodes form is laid out once per run of steps whose parent links stay consistent, so an insert doesn't move other nodes and a re-parent (rotation, union) starts a new layout. Trees wider than 6 columns get narrower columns so their text stays ≥ 9 px at 390 px; a `nodes` forest with many more leaves than that can still shrink below it. The strip wraps at 8 cells of 32 px. Fixture: `tests/fixtures/pages/fx2-tree.md`.

### kind=graph — BFS/DFS, shortest paths, topological sort, components, MST

The structure is given once, next to `steps`, in a spec-level `graph` (checked once, reported at step 0 by `graphSpecErrors`):

```json
{ "graph": { "directed": true, "weighted": true,
    "nodes": [{ "id": "S", "label": "S", "x": 0, "y": 1 }],     // x 0–4, y 0–3 on a coarse grid; every node or none (then a circle, first node on top)
    "edges": [["S", "A", 4]] },                                  // [from, to, w?]; w exactly when weighted
  "steps": [{ "state": {
    "nodes": { "S": { "state": "frontier", "badge": "0" } },     // state: idle | frontier | current | done (white | grey | black alias idle | frontier | done)
    "edges": { "S-A": "relaxed" },                               // tree | relaxed | rejected | chosen | back; undirected: "A-S" names the same edge
    "lists": { "heap": ["S:0"] }, "vars": { "d": 0 },            // side panel
    "mark": ["A"], "active": "S"                                 // one step
  } }] }
```

Caps: ≤ 10 nodes, ≤ 14 edges; no self-loops or duplicate edges; unique node ids. `graphStateErrors` checks every node, edge, `mark` and `active` id against `spec.graph`, the state names, and two names for one undirected edge. Looks (never colour alone): frontier = dashed accent outline, current = filled accent, done = green fill plus a second ring, `mark` = dotted outer ring, `active` = heavy ink outline; edges differ by width and dash (tree thick, relaxed dashed, rejected dotted and faded, chosen thick green, back long dash). `badge` sits upper right of the node. A node whose state or badge changed pops (never on step 0). The viewBox is cropped to the rows in use; a directed pair `u→v`, `v→u` draws as two curves; weights are chips drawn after all edges. Layout: `layoutGraph`, `clipToRim`. Fixture: `tests/fixtures/pages/fx3-graph.md`.

### kind=grid — DP tables, grid BFS, flood fill, backtracking boards

```json
"state": {
  "cells":    [[0, 0, 0], [0, "", ""]],      // rows of values, rectangular, ≤ 7×7; "" = not filled yet
  "rowHeads": ["ε", "A"], "colHeads": ["ε", "B", "A"],   // head bands, one label per row / column
  "visited":  [[0, 0]],                      // shaded + outlined
  "path":     [[0, 0], [1, 1]],              // a line through cell centres
  "style":    { "1,2": "pruned" },           // "r,c": pruned (dashed, faded) | ghost (dashed, dim label)
  "rowPtr":   { "i": 1 }, "colPtr": { "j": 2 },   // pointers outside the heads; names on one index share a label ("i,j")
  "lists":    { "queue": ["0,0"] }, "vars": { "best": 3 },  // side panel
  "mark":     [[0, 1]],                      // one step: hatched overlay
  "active":   [1, 2],                        // one step: heavy outline
  "deps":     [[0, 1], [1, 1]]               // one step: arrows into `active` (needs `active`)
}
```

Looks: visited = shaded and outlined, mark = hatch, active = 3 px outline, dep = dashed outline, pruned = dashed and faded, ghost = dashed with a dim italic label. A changed value pops (never on step 0). Cells are 42 px; head bands are 28 px; the row-pointer band grows with the longest joined label over all steps (about 7.2 px per char plus 8 px, min 16) and the column-pointer band is 16 px, all sized once so the drawing never changes size. 7×7 with one-char heads and both pointer bands is 354 px wide (the 358 px stage at 390 px); longer pointer names widen it. `gridStateErrors` checks rows are arrays, rectangular, ≤ 7×7, head counts, and that `active`, `mark`, `deps`, `visited`, `path`, `style` keys and pointers fall inside the grid. Layout: `layoutGrid`. Fixture: `tests/fixtures/pages/fx4-grid.md`.

A step without `state` means "no change" for all three merging kinds. Every list in `lists` must be an array.

## diagram (`widgets/diagram.js`)

```json
{
  "direction": "down" | "right",
  "nodes": [ { "id": "a", "label": "text\nsecond line", "kind": "box|pill|cyl|note", "row": 0 } ],
  "edges": [ { "from": "a", "to": "b", "label": "text", "dashed": true } ]
}
```

- Rows (or columns for `right`) are computed from edge depth; `row` overrides.
- Arrows: down/up between rows (curved), left/right within a row (straight). Labels get a background pill.
- Up to ~7 nodes per row before labels collide. Split big pictures into two diagrams.
- Good uses: state machines (Promise, request, form status), layer diagrams (router → middleware → handler → db), data-flow (props down / events up), cache decision trees (`"kind": "note"` for the question nodes).

## plot (`widgets/plot.js`)

Spec: the `::: plot` keys (`x`, `y`, `points`, `fns`, `params`, `residuals`, `readouts`; see content-format). The build
checks and evaluates it with `assets/runtime/plot-spec.js`; the widget compiles it with the same module (`compilePlot`)
and formats numbers with `formatReadout` (3 decimals, trailing zeros trimmed).

- **Renderer:** JSXGraph, vendored to `/assets/vendor/jsxgraph.js` (pinned in `package.json`, bundled by `scripts/vendor.mjs`)
  and loaded by `await import()` inside `mount`, so only pages with a plot fetch it. No JSXGraph name reaches the spec:
  swapping the renderer touches `plot.js` only.
- **DOM contract** (smoke relies on it), inserted after the caption:
  - `div.plot-board#<blockId>-board` (`role="img"`, `aria-label` = caption text) holds JSXGraph's `svg`; tick labels are `.JXGtext`.
  - `.plot-params` → one `label.plot-param` per param: name, `input[type=range]` (`aria-label` = param name), `span.plot-value`.
  - `.plot-readouts` → one `<output aria-live="polite">` per readout, text = `formatReadout(value)`.
  - every function graph's SVG path carries class `plot-fn`.
- **Board:** axes on; navigation, copyright, zoom, pan, highlighting and infoboxes off; `keepAspectRatio: false`; the bounding
  box is padded 7% on the low x side and 8% on the low y side so tick labels aren't clipped. The axes cross at the
  origin clamped into the ranges (`clamp(0, x0, x1)`, `clamp(0, y0, y1)`), so a range that leaves out 0 keeps its
  axis lines and labels; the x label at the crossing is blanked (it would sit on the y axis line), the y axis labels
  that corner. Tick labels carry `plot-tick-x` / `plot-tick-y` besides `JXGtext`. Draw order: residual segments,
  function graphs, fixed points.
- **Tick spacing** is the widget's (JSXGraph's `insertTicks` can leave labels closer than its `minTicksDistance`):
  per axis the smallest 1/2/5·10ⁿ that gives at most ~10 ticks and at least a label's room between ticks
  (x: 7 px per digit + 14 px gap, 20 px below 420 px board width; y: 18 px, 24 px below 420). A ResizeObserver
  recomputes it when the board resizes.
- **Slider `input`** → param value → `board.update()` → readouts recomputed.
- **Theme:** colours are `var(--token)` strings, so a live `data-theme` toggle restyles without a redraw:

| element | token |
|---|---|
| function line | `--acc` |
| data points | `--org` |
| residuals | `--dim`, dashed |
| grid lines, ticks | `--line` |
| axes | `--dim` |
| tick labels | `--dim`, 11 px, `--mono` (CSS `.plot-board .JXGtext`) |
| board background, border | `--card`, `--line` (CSS `.plot-board`) |

- Errors in `mount` (async) land in boot's `.widget-error`. Plots record no progress.

## playground (`widgets/playground.js`) and exercise (`widgets/exercise.js`)

Both share `sandbox.js`:

| `data-mode` | runs in | has | notes |
|---|---|---|---|
| `worker` | module Worker | `console`, timers, `fetch` (but no network), `structuredClone`, Web APIs without DOM | terminated on timeout → real infinite-loop protection |
| `dom` | sandboxed iframe (`allow-scripts`) | `document`, `#root`, React via import map, live preview under the output | logs keep streaming after "done" so interactive UIs work |
| `express` | worker + `sim-express` prelude | globals `express`, `request` | `import express from "express"` lines are dropped; other bare imports fail |

Shared prelude (both modes):

- `console.*` captured and formatted (`{ a: 1 }`, `Map(1) { "k" => 1 }`, `[Function: f]`, `10n`).
- `test(name, fn)`, `assert(c, msg)`, `assert.equal(a, b, msg)` (deep), `assert.notEqual`, `assert.throws(fn)`, `assert.rejects(promiseOrFn)`.
- Code is wrapped in an async IIFE: top-level `await` works; `import` lines are hoisted out.
- After the body finishes the sandbox waits `settleMs` (80 ms) for pending timers, then reports. Timers longer than that won't be captured — keep demo delays ≤ 50 ms.
- Timeout 3 s.

### sim-express API (express mode)

```js
const app = express();                       // also express.Router(), express.json(), express.urlencoded(), express.static()
app.use([path], ...fns);  app.get/post/put/patch/delete/all(path, ...fns);
app.listen(port, cb);                        // prints "(listening on … — simulated)"

// req: method, path, url, originalUrl, params, query, body, headers, get(name), ip
// res: status(c), set(k, v), get(k), type(t), json(b), send(b), end(), sendStatus(c), redirect(url), cookie(k, v), locals, statusCode, headersSent
// next(), next(err); error handlers are (err, req, res, next)

const r = await request(app, { method: "POST", path: "/users?x=1", body: { name: "n" }, headers: { authorization: "Bearer t" } });
r.status; r.headers; r.body;                 // body is parsed when content-type is application/json
```

Unmatched routes → 404 `{ error: "Cannot GET /x" }`; unhandled error → 500 `{ error }`; a handler that neither responds nor calls `next()` → `request` rejects after 1 s with "never responded". `express.json()` parses a string body; object bodies pass through.

## recall (`widgets/recall.js`)

Cards are `<dt>/<dd>` pairs. Per-card progress key `<blockId>#<index>` — so **appending** cards is safe, inserting shifts keys (acceptable; only review scheduling resets). Grades: again (10 min) / good (1 → 3 → 7 → 14 → 30 days). `review.html` fetches every lesson and gathers due cards.

## Progress (`progress.js`, localStorage `curriculum-progress-v3`)

```json
{ "version": 3,
  "lessons": { "1f": { "read": "ISO|null", "opened": "ISO", "counts": { "exercise": 4, "recall": 1 } } },
  "blocks":  { "1f-11": { "passed": true, "attempts": 2, "lastSeen": "ISO" } },
  "cards":   { "1f-17#0": { "due": "ISO", "interval": 3, "reps": 2, "lastGrade": "good" } } }
```

A lesson is *complete* when every exercise block has passed; the read tick decides only lessons with no exercises. The learner exports this as `progress/progress.json` (Progress page → Export); the `tutor` agent reads it from there.
