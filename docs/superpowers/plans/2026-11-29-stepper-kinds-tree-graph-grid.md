summary: Card #18 implementation plan in 12 tasks over three shippable phases: split stepper.js per kind (proved unchanged by a snapshot), then the shared base and tree (stepper-spec.js merge/checks, side panel, LeetCode level parsing, run-stable layout, build/validate/smoke wiring, fx2), then graph (fx3), then grid (fx4), each phase ending with npm run check clean.

# Stepper kinds: tree, graph, grid — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `kind=tree`, `kind=graph` and `kind=grid` steppers, plus a shared base (carry-over, side panel, pure checks, smoke walk), without changing the existing four kinds.

**Architecture:** `widgets/stepper.js` becomes a thin re-export of `widgets/stepper/index.js`, with one file per kind. All pure logic lives in `assets/runtime/stepper-spec.js`: the merge rule, per-kind checks and LeetCode parsing. Build, validate, vitest and the widget all import it. Each new kind has a pure `layout*()` that vitest tests without a DOM, and a `render*()` that returns a `div.st-multi` holding the structure SVG(s) and the HTML side panel.

**Two small departures from the design (both the planner's call):** `boot.js` keeps loading `widgets/stepper.js`, which becomes a one-line re-export of `widgets/stepper/index.js`, so `boot.js` is untouched. Build reports check **errors** only; the "no visible change" **warnings** come from validate, which runs in `npm run validate`, `lesson` and `check`, so authors still see them.

**Tech Stack:** plain ES modules, hand-rolled SVG, vitest 2.1.8, playwright-core (smoke), Node ≥ 20. No new dependency.

**Spec:** `docs/superpowers/specs/2026-11-29-stepper-kinds-tree-graph-grid-design.md` (approved 2026-11-29). Lab PoC: `~/lab/tutor-agent/18/clone` (diff: `~/lab/tutor-agent/18/poc/poc.diff`); traces: `~/lab/tutor-agent/18/traces.mjs`. If the lab is gone: `docs/agents/frontend/reports/18-tree-stepper-kinds.md`.

## Global Constraints

- d1a, d1b and d2b steppers (`kind=array`) render byte for byte as before. `tests/tools/stepper-snapshot.mjs --check` proves this after Tasks 1, 3, 8, 10 and 12.
- Carry-over, the side panel and the new checks apply only to `MERGING = tree, graph, grid`.
- Merge rule: plain objects merge key by key, recursively; arrays and scalars replace; `null` removes a key at any depth. `mark`, `active` and `deps` are never carried.
- Caps (hard errors): tree ≤ 15 nodes and ≤ 4 levels (on the parsed tree); graph ≤ 10 nodes, ≤ 14 edges, `x` 0–4, `y` 0–3; grid ≤ 7×7 cells plus heads.
- No state is shown by colour alone: each also differs by outline, dash, weight or ring, in light and dark. Use only theme variables (`--card --line --acc --acc-soft --on-acc --ink --dim --sunk --ok --ok-soft`). No `border-left` stripes (card #13 validate rule). Add every new `.new` animation to the `prefers-reduced-motion` rule.
- No layout library, no new npm dependency, no lesson HTML outside `build.mjs`.
- Run the browser gates with `CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`.
- Fixture traces come from running code: the generators live in `tests/fixtures/traces/` and their JSON output is pasted into the fixture `.md`.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **A tree step that drops a node the previous step had (delete) in the `level` form.** Expect the other nodes to keep their columns; no NaN. Test in Task 4 (`layoutTree keeps columns when a level-form node is deleted`).
2. **A carried pointer or badge whose node a later step removes.** Expect a clear check error ("pointer p = 7 is not a node"), not a silent missing label. Test in Task 2 (`stepperErrors reports a carried pointer to a removed node`).
3. **An undirected graph step written as `"B-A"` for edge `["A","B"]`.** Expect the same edge to be styled; the check accepts it. Test in Task 9.
4. **A long side list** (Dijkstra heap with 8 entries, a 15-item traversal output) at 390 px. Expect the chips to wrap with no horizontal scroll. Pinned by the fx3 Dijkstra trace and smoke's 390 px scrollWidth check (Task 10).
5. **A grid with heads on one axis only** (rotting oranges has none, LCS has both). Expect no empty head band where there are no heads. Test in Task 11 (`layoutGrid omits head bands when heads are absent`).

---

## Phase 1: split + shared base + tree

### Task 1: Split `stepper.js` per kind, unchanged output

**Files:**
- Create: `assets/runtime/widgets/stepper/index.js` (the `mount()` and `RENDERERS` from today's file), `stepper/svg.js` (`s`, `text`, `box`, `sameSet`), `stepper/queue.js`, `stepper/chain.js`, `stepper/timeline.js`, `stepper/array.js` (one renderer each, moved byte for byte)
- Modify: `assets/runtime/widgets/stepper.js` → only `export * from "./stepper/index.js";` plus the header comment. `boot.js` loads `./widgets/${type}.js`, so it stays untouched.
- Create: `tests/tools/stepper-snapshot.mjs`, `tests/fixtures/stepper-baseline.json`

**Interfaces:**
- Produces: `index.js` exports `RENDERERS`, `mount`, and re-exports `renderQueue`, `renderChain`, `renderTimeline`, `renderArray`. `svg.js` exports `s(tag, attrs, ...children)`, `text(x, y, str, cls?, anchor?)`, `box(x, y, w, h, label, cls?)`.
- Produces: `node tests/tools/stepper-snapshot.mjs [--write|--check] [ids…]`. It builds, starts `scripts/dev.mjs` on a free port (same pattern as `scripts/smoke.mjs:40-56`), opens each lesson in the manifest at 1100 px, and records every stepper's `.st-stage` `innerHTML` at every step (clicking Next). `--write` saves `{ "<blockId>": ["<html step 1>", …] }` to `tests/fixtures/stepper-baseline.json`. `--check` compares and prints `stepper-snapshot: N steppers unchanged` or each differing block id and step, exiting 1 on any difference.

- [ ] **Step 1:** Write `tests/tools/stepper-snapshot.mjs` against the *unsplit* code, then run `CHROME=… node tests/tools/stepper-snapshot.mjs --write`. Expected: the baseline has 5 steppers (d1a-02, d1b-02, d1b-05, d2b-02, d2b-07).
- [ ] **Step 2:** Do the split. Each `stepper/<kind>.js` imports from `./svg.js`, and `index.js` imports `h, blockJSON, esc, icon` from `../../ui.js` and `recordBlock` from `../../progress.js`.
- [ ] **Step 3:** Run `CHROME=… node tests/tools/stepper-snapshot.mjs --check`. Expected: `stepper-snapshot: 5 steppers unchanged`.
- [ ] **Step 4:** Run `CHROME=… npm run check` and `npm test`. Expected: `smoke: all good`; `npm test` passes with the same count as on main.
- [ ] **Step 5:** Commit `stepper: split widget per kind (no behaviour change) + snapshot check`.

### Task 2: `stepper-spec.js` — merge, resolve, shared checks

**Files:**
- Create: `assets/runtime/stepper-spec.js`
- Test: `tests/stepper-spec.test.mjs`

**Interfaces:**
- Produces (all pure, no DOM):
  - `MERGING: Set<string>` = `tree, graph, grid`
  - `ONE_STEP: string[]` = `["mark", "active", "deps"]`
  - `STATE_KEYS: Record<"tree"|"graph"|"grid", string[]>`:
    - tree: `level nodes showArray visited style badge pointers lists vars mark active`
    - graph: `nodes edges lists vars mark active`
    - grid: `cells rowHeads colHeads visited path style rowPtr colPtr lists vars active mark deps`
  - `mergeState(base: object, patch: object): object`. Returns a new object and never mutates its inputs.
  - `resolveSteps(kind: string, spec: { steps: {state?}[] }): object[]`. For a kind not in `MERGING`: `steps.map(s => s.state || {})`. Otherwise `out[i] = mergeState(withoutOneStep(out[i-1] || {}), steps[i].state || {})`.
  - `stepperErrors(kind: string, spec): { step: number, level: "error"|"warn", msg: string }[]`. `step` is 1-based; 0 means spec level. It returns `[]` for kinds not in `MERGING`. For merging kinds it reports:
    - an unknown top-level key in a step's raw `state` → error `unknown key "marks" (tree keys: …)`;
    - per-step kind errors from `KIND_CHECKS[kind](resolved[i], spec)`;
    - a warning `no visible change from step N` when `JSON.stringify(resolved[i]) === JSON.stringify(resolved[i-1])` and `steps[i].line === steps[i-1].line`.
  - `KIND_CHECKS: Record<string, (state, spec) => string[]>`. Tasks 4, 9 and 11 fill in tree, graph and grid. Until then each entry is `() => []`. A spec-level check (graph) runs once and reports `step: 0`.

- [ ] **Step 1: Write the failing tests** in `tests/stepper-spec.test.mjs`:
  - `mergeState merges objects recursively, replaces arrays`: `mergeState({badge:{a:"1"}, level:[1,2]}, {badge:{b:"2"}, level:[3]})` → `{badge:{a:"1",b:"2"}, level:[3]}`
  - `mergeState removes keys set to null at any depth`: `mergeState({badge:{a:"1",b:"2"}, vars:{x:1}}, {badge:{a:null}, vars:null})` → `{badge:{b:"2"}}`
  - `resolveSteps drops one-step keys before merging`: tree steps `[{state:{level:[1],mark:[0],active:0}},{state:{badge:{0:"x"}}}]` → second resolved is `{level:[1], badge:{0:"x"}}`
  - `resolveSteps leaves old kinds as written`: `resolveSteps("array", {steps:[{state:{cells:[1]}},{state:{mark:[0]}}]})` → `[{cells:[1]},{mark:[0]}]`
  - `stepperErrors flags an unknown key`: tree step with `marks:[0]` → one error with step 1, matching `/unknown key "marks"/`
  - `stepperErrors warns on no visible change`: two tree steps with equal state and equal `line` → `{step:2, level:"warn"}`; the same with different `line` → no warning; equal state with a different `mark` → no warning
  - `stepperErrors is empty for old kinds`: `stepperErrors("queue", anything)` → `[]`
  - `stepperErrors reports a carried pointer to a removed node` (Review Focus 2): this test is written here and passes after Task 4. Mark it `it.todo` until then, and switch it to `it` in Task 4. Steps: `{level:[1,2,3], pointers:{p:2}}` then `{level:[1,2]}` → step 2 error matching `/pointer p = 2 is not a node/`.
- [ ] **Step 2:** Run `npx vitest run tests/stepper-spec.test.mjs`. Expected: FAIL (module not found).
- [ ] **Step 3:** Implement the module. "Plain object" means `Object.getPrototypeOf(v) === Object.prototype`.
- [ ] **Step 4:** Run it again. Expected: all pass except the todo.
- [ ] **Step 5:** Commit `stepper-spec: merge rule, resolveSteps, shared checks`.

### Task 3: Widget wiring — resolved states, ctx, side panel

**Files:**
- Modify: `assets/runtime/widgets/stepper/index.js` (`mount`)
- Create: `assets/runtime/widgets/stepper/panel.js`
- Modify: `assets/styles.css` (append a `/* stepper side panel */` block)
- Test: `tests/stepper-panel.test.mjs`

**Interfaces:**
- Consumes: `resolveSteps` (Task 2).
- Produces:
  - `mount()` computes `states = resolveSteps(kind, spec)` and a `ctx = { states, spec, i }` (with `i` updated on every `go`). It calls `render(states[i], states[i-1] || {}, ctx)`. The old renderers ignore the third argument.
  - `panelModel(state, prev): { lists: { name, items: { text, isNew }[] }[], vars: string | null, varsChanged: boolean }`. This is pure. A list keeps its key order, an item is new when the previous list didn't contain it (count-aware, so a duplicate push is new), and an empty list yields `items: []`.
  - `renderPanel(state, prev): HTMLElement | null`. It draws `div.st-panel`: one `div.st-list` per list (label `span.st-list-name`, then `span.st-chip`/`.st-chip.new` items, or `span.st-empty` "empty"), plus `div.st-vars` in the same `k = v` format as the `array` kind. It returns `null` when there are neither lists nor vars.
  - The new renderers return `div.st-multi` = [structure svg(s), panel]. The panel is HTML, so it wraps at phone width and never sets the SVG's width.

- [ ] **Step 1: Write the failing tests:** `panelModel marks new and duplicate items` (`{lists:{queue:["A","B"]}}` vs prev `{lists:{queue:["A"]}}` → B new, A not; `["A","A"]` vs `["A"]` → the second A new); `panelModel keeps an empty list` (`{lists:{queue:[]}}` → one list with `items: []`); `panelModel formats vars like the array kind` (`{vars:{i:3,s:"ab"}}` → `"i = 3    s = ab"`).
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement `panel.js` and the `mount` change, and add the CSS: chips are pill boxes with `--sunk` fill and a `--line` outline; `.new` uses the `st-pop` animation; `.st-list` is `flex-wrap: wrap`.
- [ ] **Step 4:** Run the tests and `CHROME=… node tests/tools/stepper-snapshot.mjs --check`. Expected: PASS and `5 steppers unchanged`.
- [ ] **Step 5:** Commit `stepper: resolve states at mount, ctx, side panel`.

### Task 4: Tree — LeetCode parsing, checks, layout

**Files:**
- Modify: `assets/runtime/stepper-spec.js` (add `parseLevel`, `treeShape`, `treeStateErrors`; set `KIND_CHECKS.tree`)
- Create: `assets/runtime/widgets/stepper/tree.js` (`layoutTree` only in this task)
- Test: `tests/stepper-tree.test.mjs`; switch the todo in `tests/stepper-spec.test.mjs` on

**Interfaces:**
- Produces in `stepper-spec.js`:
  - `parseLevel(level: (scalar|null)[]): { nodes: { key: number, label: string, pos: number, depth: number, parentKey: number|null }[], leftover: number }`. `key` is the index in `level`, and `pos` is the heap position (root 0, children `2p+1`, `2p+2`). `leftover` counts non-null entries no slot could take.
    ```
    if level is empty or level[0] == null: no nodes
    queue = [root (key 0, pos 0)]; i = 1
    while queue and i < level.length:
      n = queue.shift()
      for side in [left, right]: if i < level.length: v = level[i]; if v != null: child (key i, pos 2n.pos+1|+2, parentKey n.key) → nodes, queue; i++
    leftover = count of non-null level[j] for j ≥ i
    ```
  - `treeShape(state): { form: "level"|"nodes", keys: Set<string>, parent: Map<string,string|null>, side: Map<string,"L"|"R"|undefined>, depth: number, errors: string[] }`. Keys are strings: the index in the level form, the id in the nodes form.
  - `treeStateErrors(state): string[]`, with these messages:
    - `needs exactly one of "level" or "nodes"`
    - `N nodes: at most 15 fit a phone`
    - `N levels: at most 4 fit a phone`
    - `level has N value(s) after the last slot` (leftover > 0)
    - `duplicate node id "x"`, `node "x" has unknown parent "y"`, `node "x" is in a cycle`
    - `side must be "L" or "R"`, `node "y" has two "L" children`
    - `"showArray" needs the "level" form`
    - `<field> <key> is not a node` for `mark`, `active`, `visited`, `style`, `badge` and `pointers` (pointers phrased `pointer p = 2 is not a node`)
    - `style "x" must be pruned|end|ghost`
- Produces in `tree.js`:
  - `layoutTree(state, ctx: { states: object[], i: number }): { nodes: { key: string, label: string, depth: number, slot: number }[], edges: [string, string][], slots: number, depth: number }`. `depth` and `slots` are sized over **all** `ctx.states`, so the drawing height and width are constant.
  - Level form: slot from position, `span = slots / 2**d`, `slot = (pos - (2**d - 1)) * span + span/2 - 0.5`, with `slots = 2 ** maxDepthOverAllStates`. Columns follow the position, so a heap swap or a delete leaves the other nodes in place.
  - Nodes form, **runs**: walk the states and extend the current run while the union of `id → parent` (and `id → side`) stays conflict-free. A step that gives a node a different parent or side starts a new run. Lay out each run once over the union of its nodes, in first-appearance order. A node with any child that has a `side` is binary and uses in-order slots (an empty side takes no slot, so a lone right child sits to the right). Other nodes centre over their children in list order. Roots (no parent) go side by side in list order. Each step draws only its own nodes at its run's positions, so a deleted node leaves a gap. Cache runs per `ctx.states` in a `WeakMap`.
  - `stripLayout(n: number): { cell: 32, perRow: 8, rows: number, cells: { i, row, col }[] }`.

- [ ] **Step 1: Write the failing tests** in `tests/stepper-tree.test.mjs`:
  - `parseLevel follows LeetCode, not heap indexing`: `[1,null,2,null,3]` → keys 0, 2, 4 at positions 0, 2, 6, depths 0, 1, 2
  - `parseLevel matches heap indexing for a complete tree`: `[3,5,4,9,8,7,2]` → pos equals key for every node
  - `parseLevel counts leftovers`: `[1,null,null,5]` → `leftover: 1`
  - `degenerate chain fits 4 levels`: `treeStateErrors({level:[1,null,2,null,3,null,4]})` → `[]`; with a 5th node → contains `5 levels: at most 4 fit a phone`
  - `16 nodes is an error`: a complete 16-entry level → contains `16 nodes: at most 15 fit a phone`
  - `nodes form: unknown parent, cycle, two L children, bad style` → one message each, as above
  - `forest: two roots are allowed`: `nodes:[{id:"a"},{id:"b"},{id:"c",parent:"a"}]` → `[]`
  - `layoutTree keeps columns over a heap swap`: steps `[3,5,4,9,8,7,2]` then `[3,5,2,9,8,7,4]` → the slot of every key is the same in both
  - `layoutTree keeps columns when a level-form node is deleted` (Review Focus 1): `[5,3,8,1,4]` then `[5,3,8,1]` → keys 0–3 have the same slots in both steps
  - `layoutTree sizes for the deepest step`: a 2-level step in a run whose last step has 4 levels → `depth: 3` on both
  - `lone right child sits right of its parent`: `nodes:[{id:"r",label:"5"},{id:"x",label:"7",parent:"r",side:"R"}]` → `slot(x) > slot(r)`
  - `insert keeps other nodes still`: a BST of 5 nodes, then the same plus one insert → the 5 old ids keep their slots
  - `rotation starts a new run, later steps stay stable`: insert-then-rotate trace (3 steps: insert, before rotation, after rotation where `b` becomes the parent of `a`, then one more insert) → step 3's slots differ from step 2's, and step 4's old ids match step 3's
  - `forest roots sit side by side in list order`: `slot(a) < slot(b)`
  - `stripLayout wraps at 8`: `stripLayout(15)` → `rows: 2`, cell 8 at `{row:1, col:0}`
- [ ] **Step 2:** Run `npx vitest run tests/stepper-tree.test.mjs tests/stepper-spec.test.mjs`. Expected: FAIL.
- [ ] **Step 3:** Implement as specified above.
- [ ] **Step 4:** Run the tests. Expected: PASS, including the former todo.
- [ ] **Step 5:** Commit `tree: LeetCode level parsing, checks, run-stable layout`.

### Task 5: Tree renderer, array strip, styles, registration

**Files:**
- Modify: `assets/runtime/widgets/stepper/tree.js` (add `renderTree`), `stepper/index.js` (`RENDERERS.tree`), `assets/styles.css` (append a `/* stepper: tree */` block), `scripts/validate.mjs:25` (`STEPPER_KINDS` += `"tree"`)

**Interfaces:**
- Consumes: `layoutTree`, `stripLayout`, `parseLevel` (Task 4); `renderPanel` (Task 3); `s`, `text` (Task 1).
- Produces: `renderTree(state, prev, ctx): HTMLElement` (`div.st-multi`). It holds:
  - the tree SVG, `class="st-svg st-tree"`, `style="max-width: Wpx"`;
  - with `showArray`, a second SVG `st-svg st-strip` built from `stripLayout`, with the same `mark` (as indices) and pointer labels;
  - the panel.

  Element classes:
  - node `g.st-tnode` + `mark | active | visited | pruned | end | ghost | new`;
  - badge `text.st-badge` (lower right);
  - pointer `g.st-ptr` (upper right, stacking, `new` when moved);
  - edge `line.st-edge` (pruned and ghost edges dashed).

  Use the PoC geometry: `r 19, colW 50, rowH 68, pad 24`.

- [ ] **Step 1:** Implement, porting `renderTree` from `~/lab/tutor-agent/18/clone/assets/runtime/widgets/stepper.js`: drop `edge` labels, read `level`/`showArray` instead of `cells`/`array`, take the strip out of the tree SVG and add the styles. Looks: `mark` filled `--acc` with `--on-acc` text · `active` 3 px `--acc` outline · `visited` `--acc-soft` fill and 2.5 px outline · `pruned` dashed outline, opacity .55 · `ghost` dashed outline, `--dim` italic label · `end` a second ring at r+4.
- [ ] **Step 2:** Run `npm test`. Expected: PASS. Run `CHROME=… node tests/tools/stepper-snapshot.mjs --check`. Expected: unchanged.
- [ ] **Step 3:** Commit `tree: renderer, wrapped array strip, styles`.

### Task 6: Build and validate run the checks

**Files:**
- Modify: `scripts/build.mjs` (`case "stepper"`, ~line 215)
- Modify: `scripts/validate.mjs` (`case "stepper"`, ~line 232)
- Test: `tests/build.test.mjs` (extend)

**Interfaces:**
- Consumes: `stepperErrors` (Task 2).
- Build: after `json(...)`, run `stepperErrors(kind, spec)`. The first `level: "error"` calls `fail(\`step ${step}: ${msg}\`)`, which throws `SourceError(b.line, "#NN stepper: step N: …")` → `src/…md:LINE`. Use `spec:` instead of `step 0:` for spec-level errors. Build also fails on a `kind=` not in validate's `STEPPER_KINDS`; import the list from a shared place, by moving `STEPPER_KINDS` into `stepper-spec.js` and having validate re-export it. Warnings are not reported by build.
- Validate: each error → `E(b, "step N: msg")`, each warning → `W(b, …)`.

- [ ] **Step 1: Write the failing tests** in `tests/build.test.mjs`, using the existing `SRC` pattern with a tree stepper source:
  - `build rejects a tree step with a mark on a missing node`: `renderLesson` throws, with a message matching `/#02 stepper: step 2: mark 9 is not a node/` and `.line` equal to the block's line
  - `build rejects an unknown stepper kind`: `kind=heap` → throws, matching `/kind/`
  - `build accepts a valid tree stepper`: the HTML contains `data-kind="tree"`
- [ ] **Step 2:** Run `npx vitest run tests/build.test.mjs`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npx vitest run tests/build.test.mjs` and `npm run validate`. Expected: PASS and validate clean on d1a/d1b/d2b.
- [ ] **Step 5:** Commit `build, validate: run stepper checks; build errors at src line`.

### Task 7: Smoke walks every step; fixtures count

**Files:**
- Modify: `scripts/smoke.mjs` (replace the lesson stepper loop at ~line 443; the fixture loop at ~line 287; the 390 px fixture block at ~line 320)
- Modify: `tests/fixtures-build.test.mjs`

**Interfaces:**
- Produces: `walkSteppers(page, where): Promise<number>`. For each `section.block[data-block="stepper"]`, at every step it fails when any attribute value in `.st-stage svg *` (and on the svg itself) matches `/NaN|undefined/`. Text content is not checked. It then clicks Next (guard 60) and fails if the block never gets `.done`. It returns the stepper count.
- Fixture run:
  - Call `walkSteppers` and add `"N steppers"` to the summary.
  - Require KaTeX only when the page links `/assets/vendor/katex/katex.min.css` (build adds that link only to pages with math).
  - At 390 px, fail when any non-empty `.st-svg text` has a bounding-box height under 9 (`N stepper labels render under 9px tall`). The existing scrollWidth ≤ 390 check covers the panels.
- `fixtures-build.test.mjs`: `expect(built).toBe(<count of .md in tests/fixtures/pages>)`, computed with `readdirSync`.

- [ ] **Step 1:** Change `fixtures-build.test.mjs` as above and run it. Expected: PASS, since the count is still 1.
- [ ] **Step 2:** Implement the smoke changes.
- [ ] **Step 3:** Run `CHROME=… npm run smoke`. Expected: `smoke: all good`, and lesson lines still list `stepper`.
- [ ] **Step 4:** Commit `smoke: walk every stepper step, 9px check on fixtures, math optional`.

### Task 8: fx2 tree fixture, docs, phase 1 gate

**Files:**
- Create: `tests/fixtures/traces/tree.mjs` (prints the JSON of each fx2 stepper; run with `node tests/fixtures/traces/tree.mjs`), `tests/fixtures/pages/fx2-tree.md`
- Modify: `.claude/skills/content-format/SKILL.md` (stepper section), `.claude/skills/site-contract/SKILL.md` (runtime map row, `stepper-spec.js`, file layout), `.claude/skills/site-contract/references/widgets.md` if it lists stepper kinds

**Interfaces:**
- fx2 steppers, each from `tree.mjs`:
  1. heap push 2 into `[3,5,4,9,8,7]` with `showArray` (the lab trace, renamed, 7 steps);
  2. d4b height-balanced check on `[1,2,3,4,null,null,null,5]` with `badge` heights and the early −1 exit;
  3. BST insert of 7 into `5,3,8,1,4` (nodes form, `side`);
  4. trie of `car, cat, do` with `end` styles;
  5. union-find forest with 2 roots that merge;
  6. fib(4) memo tree with `pruned`/`ghost` and `lists.stack` as the call stack.

  Each has `code` and a `line` on every step.
- content-format additions:
  - the carry-over paragraph ("each step lists only what changed; `mark`, `active` and `deps` last one step, so restate them; `null` removes");
  - the `tree` row (keys table from the design) and one short example;
  - the `array` row: "≤ 10 cells";
  - "for steppers longer than ~8 steps, generate the steps by running the algorithm in a small script and paste its JSON (see `tests/fixtures/traces/`)";
  - the 15-node / 4-level cap.

- [ ] **Step 1:** Write `tree.mjs`, run it, and paste each output into `fx2-tree.md`.
- [ ] **Step 2:** Run `npm run fixtures`. Expected: no errors. Fix any check error in the generator, not in the `.md`.
- [ ] **Step 3:** Write the docs.
- [ ] **Step 4: Phase gate.** Run `CHROME=… npm run check`, `npm test` and `CHROME=… node tests/tools/stepper-snapshot.mjs --check`. Expected: `smoke: all good` with `fx2 … 6 steppers` and no 390 px failures, all tests green, `5 steppers unchanged`.
- [ ] **Step 5:** Commit `tree: fx2 fixture from traces, content-format and site-contract docs`.

## Phase 2: graph

### Task 9: Graph checks and layout

**Files:**
- Modify: `assets/runtime/stepper-spec.js` (`graphSpecErrors`, `graphStateErrors`, `edgeKey`; `KIND_CHECKS.graph`; `STEPPER_KINDS` += `"graph"`)
- Create: `assets/runtime/widgets/stepper/graph.js` (`layoutGraph`, `clipToRim`)
- Test: `tests/stepper-graph.test.mjs`

**Interfaces:**
- `graphSpecErrors(graph): string[]`:
  - `stepper kind=graph needs a spec-level "graph"`
  - `N nodes: at most 10`, `N edges: at most 14`
  - `duplicate node id "x"`, `edge x-y: unknown node "y"`, `edge x-x: self-loops are not supported`, `duplicate edge x-y`
  - `weighted graph: edge x-y needs a number weight`, `unweighted graph: edge x-y has a weight`
  - `give every node x and y, or none`, `node "x": x must be an integer 0–4` (y: 0–3), `nodes "a" and "b" share a spot`
- `edgeKey(graph, key: string): string | null`. It returns the canonical `"u-v"` of an existing edge. In an undirected graph `"v-u"` maps to the same edge; otherwise it returns `null`.
- `graphStateErrors(state, spec): string[]`:
  - `node "x" in nodes is not a node`
  - `edge "x-y" is not an edge`
  - `node state "x" must be idle|frontier|current|done|white|grey|black`
  - `edge state "x" must be tree|relaxed|rejected|chosen|back`
  - the same "is not a node" message for `mark` and `active`
- `stepperErrors` runs `graphSpecErrors` once (`step: 0`) when the kind is graph.
- `layoutGraph(graph): { pos: Record<id, {x, y}>, W: number, H: number, edges: { key, from, to, w, curved: boolean }[] }`:
  - Author grid: `x = pad + gx * 80`, `y = pad + gy * 76`, with `pad = 36`, so W = 2·36 + 4·80 = 392 and H = 2·36 + 3·76 = 300.
  - Circle fallback: the same W/H, radius 110, the first node at the top, the rest clockwise in list order.
  - `curved` is true when `directed` and the reverse edge exists.
- `clipToRim(p, q, r): { x1, y1, x2, y2 }`: the segment from p to q, shortened by `r` at both ends.

- [ ] **Step 1: Write the failing tests:**
  - one test per error message above;
  - `"B-A" names edge A-B in an undirected graph` (Review Focus 3): `edgeKey` → `"A-B"` and `graphStateErrors({edges:{"B-A":"tree"}}, spec)` → `[]`; in a directed graph → `null` and an error;
  - `layoutGraph places author coordinates on the 80×76 grid`: node (2,1) → `{x:196, y:112}`;
  - `circle fallback puts the first node at the top`: `pos[first].x === W/2` and its y is the smallest;
  - `paired directed edges curve`: A→B with B→A → both `curved: true`, and a single edge → `false`;
  - `clipToRim shortens both ends by r`: (0,0)→(100,0), r 19 → x1 19, x2 81.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit `graph: spec and state checks, layout`.

### Task 10: Graph renderer, fx3, docs, phase 2 gate

**Files:**
- Modify: `stepper/graph.js` (`renderGraph`), `stepper/index.js` (`RENDERERS.graph`), `assets/styles.css` (`/* stepper: graph */`), `scripts/validate.mjs` (re-exported `STEPPER_KINDS` now includes graph)
- Create: `tests/fixtures/traces/graph.mjs`, `tests/fixtures/pages/fx3-graph.md`
- Modify: content-format (`graph` row and example), site-contract (runtime map)

**Interfaces:**
- `renderGraph(state, prev, ctx): HTMLElement` (`div.st-multi`):
  - It reads the structure from `ctx.spec.graph`.
  - SVG `st-svg st-graph` with `max-width: 392px`.
  - Nodes: `g.st-gnode` + state class. `white`, `grey` and `black` map to the `idle`, `frontier` and `done` classes plus `data-state` with the raw name. It also takes `mark`, `active` and `new` (state or badge changed). Node r is 19.
  - Badge: `text.st-badge` above-right of the node.
  - Edges: `path.st-gedge` + state class, with an arrowhead marker when directed (marker id unique per block, e.g. `arrow-<blockId>`). Curved paths use a quadratic curve offset by 18 px to one side.
  - Weight: `g.st-weight` (a rect chip plus text) at the midpoint.
  - The panel goes below.
- Looks:
  - nodes: `idle` (card fill, 1.5 px line) · `frontier` (dashed 2.5 px `--acc` outline) · `current` (`--acc` fill, `--on-acc` text, 3 px) · `done` (`--ok-soft` fill, solid 2.5 px `--ok`, plus a second ring);
  - edges: `tree` 3 px `--acc` · `relaxed` 2 px `--acc` dashed · `rejected` 1.5 px `--dim` dotted, opacity .6 · `chosen` 4 px `--ok` · `back` 2 px `--acc` long dash.
- fx3 steppers from `graph.mjs`:
  1. BFS visited-on-push on A–F (lab trace, 7 steps, queue list, dist badges);
  2. Dijkstra S/A/B/C with both stale pops (weighted directed, heap list as `A:3`);
  3. Kahn's topo sort on 6 nodes ending with a cycle (in-degree badges, queue and `order` lists);
  4. a 5-node undirected graph with no x/y (circle fallback, 3 steps), whose steps use `"v-u"` keys.

- [ ] **Step 1:** Implement the renderer and styles.
- [ ] **Step 2:** Write `graph.mjs` (port BFS and Dijkstra from `~/lab/tutor-agent/18/traces.mjs`, change `nodes` to carry-over deltas or keep full objects since both are valid, and add a `line` per step). Paste the output into `fx3-graph.md`, then run `npm run fixtures`. Expected: no errors.
- [ ] **Step 3:** Write the docs: the `graph` row with spec-level `graph`, the state names, a note that `white|grey|black` alias `idle|frontier|done`, and one example.
- [ ] **Step 4: Phase gate.** Run `CHROME=… npm run check`, `npm test` and the snapshot check. Expected: `smoke: all good` with fx3 `4 steppers`, no 390 px failures (scrollWidth, 9 px), tests green, `5 steppers unchanged`.
- [ ] **Step 5:** Commit `graph: renderer, fx3 fixture, docs`.

## Phase 3: grid

### Task 11: Grid checks and layout

**Files:**
- Modify: `assets/runtime/stepper-spec.js` (`gridStateErrors`; `KIND_CHECKS.grid`; `STEPPER_KINDS` += `"grid"`)
- Create: `assets/runtime/widgets/stepper/grid.js` (`layoutGrid`)
- Test: `tests/stepper-grid.test.mjs`

**Interfaces:**
- `gridStateErrors(state): string[]`:
  - `needs "cells" (rows of values)`, `row r has N cells, row 0 has M` (not rectangular)
  - `R×C cells: at most 7×7`
  - `rowHeads has N labels for R rows`, `colHeads has N labels for C columns`
  - `<field> [r,c] is outside the grid` for `active`, `mark`, `deps`, `visited` and `path`
  - `"deps" needs "active"`
  - `style key "x" must be "r,c"`, `style "x" must be pruned|ghost`
  - `rowPtr i = 9 is outside the grid` (and the same for `colPtr`)
- `layoutGrid(state): { cell: 42, headW: number, headH: number, W: number, H: number, x(c): number, y(r): number }`. `headW` is 28 when `rowHeads` is present, else 0. `headH` is 28 when `colHeads` is present, else 0. Pointer bands add 16 px on the side that has pointers. W = headW + C·42 + 2·8, H = headH + R·42 + 2·8 (+ pointer bands).

- [ ] **Step 1: Write the failing tests:**
  - one test per error message above;
  - `layoutGrid fits 7×7 with heads in 343 px`: W ≤ 343;
  - `layoutGrid omits head bands when heads are absent` (Review Focus 5): `{cells:[[1,2],[3,4]]}` → `headW 0, headH 0, x(0) === 8`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit `grid: checks and layout`.

### Task 12: Grid renderer, fx4, docs, phase 3 gate

**Files:**
- Modify: `stepper/grid.js` (`renderGrid`), `stepper/index.js` (`RENDERERS.grid`), `assets/styles.css` (`/* stepper: grid */`)
- Create: `tests/fixtures/traces/grid.mjs`, `tests/fixtures/pages/fx4-grid.md`
- Modify: content-format (`grid` row, example, granularity line), site-contract

**Interfaces:**
- `renderGrid(state, prev, ctx): HTMLElement` (`div.st-multi`). SVG `st-svg st-grid` with `max-width: Wpx`, so it never scales up.
  - Cells: `g.st-gcell` + `visited | mark | active | pruned | ghost | new` (`new` when the value changed).
  - Heads: `text.st-head`.
  - Pointers: `g.st-ptr` on the row and column head bands.
  - `deps`: `path.st-dep` arrows from each dep cell's centre to the edge of the active cell (marker id per block).
  - `path`: `polyline.st-path` through cell centres (3 px `--acc`, round joins).
  - The panel goes below.
- Looks: `visited` `--acc-soft` fill plus a 2 px outline · `mark` hatched (an SVG pattern) plus `--acc` outline · `active` 3 px `--acc` outline · `pruned` dashed, opacity .55, `ghost` dashed with a dim label.
- fx4 steppers from `grid.mjs`:
  1. LCS `ABCB` × `BDCB` with `ε` heads: zeros, then (1,1) mismatch with deps, (2,1) match with a diagonal dep, then one row per step, then the traceback path; about 10 steps;
  2. rotting oranges `[[2,1,1],[1,1,0],[0,1,1]]` by wave (cells hold the minute, `visited` grows, queue list), 5 steps;
  3. N-queens n=4 with attacked cells as `mark`, one backtrack (`style` pruned), ending in a solution.
- content-format: the `grid` row and example, and the line "a grid may fill one row per step once the first 2–3 cells have shown the pattern".

- [ ] **Step 1:** Implement the renderer and styles.
- [ ] **Step 2:** Write `grid.mjs` (port LCS and oranges from the lab traces, add N-queens). Paste the output into `fx4-grid.md`, then run `npm run fixtures`. Expected: no errors.
- [ ] **Step 3:** Write the docs.
- [ ] **Step 4: Final gate.** Run `CHROME=… npm run check`, `npm test` and the snapshot check. Expected: `smoke: all good` with fx2/fx3/fx4 stepper counts 6/4/3, no 390 px failures, tests green, `5 steppers unchanged`.
- [ ] **Step 5:** Commit `grid: renderer, fx4 fixture, docs`.
