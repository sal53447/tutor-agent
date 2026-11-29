---
name: content-format
description: The source format content creators write — one Markdown file per lesson under src/<topic>/<section>/<id>-<slug>.md, with YAML frontmatter (goals, sources, gaps) and `::: <type> #NN` blocks (concept, bridge, diagram, stepper, playground, exercise, review, recall). Load this BEFORE writing or editing any lesson source, and when answering "how do I write an exercise / stepper / recall card". Content creators never write HTML; scripts/build.mjs renders this format into pages.
---

# Lesson source format

A lesson is **one Markdown file**: `src/<topic.slug>/<section.slug>/<id>-<slug>.md`. You write content and data. `npm run build` turns it into the page; you never write or edit HTML, CSS or runtime JS. If the format can't express what you need, stop and report the gap (it goes to the site builder). Don't work around it.

The real example is `src/dsa/foundations/d1b-binary-search.md`. Copy its shape.

## File skeleton

```markdown
---
id: d1b                         # must equal the manifest id
title: Binary search and its invariant
goals:                          # what the learner can DO afterwards; exercises must test these
  - Write a binary search that terminates on every input
  - State the loop invariant and use it to pick < vs <=
sources:                        # where the facts came from (URL or "book, chapter")
  - https://en.wikipedia.org/wiki/Binary_search
gaps: []                        # open questions / things you couldn't verify
---

::: concept #01
## The idea in one line
Prose…
:::

::: stepper #02 kind=array
…
:::
```

Rules:
- **Every line is inside a block**, except blank lines and `<!-- comments -->` between blocks.
- A block opens with `::: <type> #NN [key=value …]` and closes with a line that is just `:::`.
- `#NN` is a two-digit number, unique in the file. It becomes the block id `d1b-NN`, which keys the learner's progress. **Never renumber or reuse a number.** New blocks take the next unused number, whatever their position in the file.
- Blocks don't nest. A `:::` line inside a code fence is safe.

## Markdown inside blocks

This is standard GitHub Markdown: paragraphs, lists, tables, `inline code`, links, `###` subheads. Use `##` only as the first line of a `concept`.

Code fences are ```` ```js ````, ```` ```ts ````, ```` ```py ````, ```` ```bash ````, ```` ```json ```` and so on. Only `js`/`ts`/`jsx`/`tsx` can run. `py` is display-only (Python bridges).

Callouts are blockquotes that start with a marker. The text after the marker is the label; leave it out to get the default.

```markdown
> [!py] Python
> `bisect.bisect_left(a, x)` is exactly the lower-bound loop below.

> [!warn] Gotcha
> `(lo + hi) / 2` is a float in JS — use `(lo + hi) >> 1` or `Math.floor`.
```

Kinds: `py`, `warn`, `good` (Do), `bad` (Don't), `review`.

### Math

KaTeX renders at build time. Inline: `$\hat y = mx + b$`. Display: `$$` on its own line, the TeX, `$$` on its own line.

A `$` opens math only when the next character is not whitespace, and closes it only when the previous character is not whitespace or a backslash and the next is not a digit. So prices stay text: `costs $5 and $10` has no math. Write `\$` for a literal dollar when that rule isn't enough. Code spans and fences are never math.

Math works in every Markdown surface: prose, MCQ options, hints, `explain` fences, recall cards. It does **not** work in stepper notes or diagram labels (plain text there), nor in frontmatter `goals` (math is not rendered there). A TeX typo fails the build with the block and line. Pages with math load the KaTeX stylesheet; pages without it load nothing extra.

## Block types

### `title=`: naming a block
`title="…"` is optional on any block (`::: stepper #02 kind=array title="Watch it run"`). It is shown in the lesson outline and as the block's heading (concepts keep their `##`). Inline Markdown works (`` `code` ``); an empty `title=""` is a source error. Without it the name falls back to: a concept's first `##`/`###` heading ("Reading" if none); an exercise's kind ("Predict the output", "Fix the code", "Complete the function", "Pick the answer"); "Recall cards (N)" for recall; otherwise `tag="…"`, then the type's default label ("Try it", "Python bridge", …).

Giveaway rule: an exercise title is visible before the learner starts, so name the task, not the bug or pattern ("Fix the loop", not "Fix the lo = mid infinite loop").

### concept / bridge / review: prose
```markdown
::: concept #01
## Why sorted input buys you log n
…
:::

::: bridge #03
Python's `bisect` module… (label defaults to "Python bridge"; `tag="…"` overrides)
:::

::: review #14
- **Off-by-one on `hi`.** What breaks in production, and what to do instead.
:::
```
`review` is for production and code-review concerns, not style tips.

### diagram: a static picture (states, layers, a structure)
````markdown
::: diagram #04
```json
{ "direction": "down",
  "nodes": [ { "id": "a", "label": "unsorted", "kind": "pill" }, { "id": "b", "label": "sorted", "kind": "pill" } ],
  "edges": [ { "from": "a", "to": "b", "label": "sort O(n log n)" } ] }
```
One sentence: what the picture proves (becomes the caption).
:::
````
Node `kind`: `box` | `pill` (state) | `cyl` (store) | `note`. Use `\n` in a label for two lines. Keep it to ≤10 nodes and ≤7 per row. Set `"direction": "right"` for pipelines.

### plot: a chart the learner can move

Sliders, fixed data points, curves and live numbers. Prose before the fence is the caption (Markdown, math allowed). Exactly one `json` fence. The tag defaults to `Explore`. A plot records no progress.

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

| key | required | meaning |
|---|---|---|
| `x`, `y` | yes | `[min, max]` visible ranges, `min < max` |
| `points` | one of `points`/`fns` | `[[x, y], ...]` fixed data points |
| `fns` | one of `points`/`fns` | `[{ "fn": "<JS expression of x and the params>" }]` curves |
| `params` | no | `{ name: { min, max, step, value } }`: one slider each; `name` is a JS identifier, not `x` or `points`; `min <= value <= max`, `step > 0` |
| `residuals` | no | `true` draws a dashed segment from each point to `fns[0]` |
| `readouts` | no | `[{ "label", "expr": "<JS expression of points and the params>" }]`, shown as numbers |

Unknown keys are a build error. A plot spec is code (`fn` and `expr` run through `new Function`), so keep them to expressions. The build runs every `fn` (at 9 values of x) and every `expr` once with the initial slider values: a typo, a non-numeric readout, or a `fn` that is never finite fails the build with the block's line.

### stepper: something that changes over time (the main DSA tool)
````markdown
::: stepper #02 kind=array
Optional intro sentence.
```json
{ "code": "while (lo <= hi) {\n  const mid = (lo + hi) >> 1;\n  …\n}",
  "steps": [
    { "label": "Start", "line": 1, "note": "The <em>why</em>, in one or two sentences (HTML ok).",
      "state": { "cells": [2,5,8,12,16,23,38], "pointers": { "lo": 0, "hi": 6 }, "window": [0,6], "vars": { "target": 23 } } }
  ] }
```
:::
````
Each step shows exactly one visible change. Use 6–12 steps; for steppers longer than ~8 steps, generate the steps by running the algorithm in a small script and paste its JSON (see `tests/fixtures/traces/`). The first step is the initial state and the last is the settled one. Keep `label` to 5 words or fewer. Use `note` for *why*. `line` highlights a line of `code`, which is optional but preferred and should be 12 lines or fewer.

| `kind=` | `state` | use for |
|---|---|---|
| `array` | `cells` (values, ≤ 10 cells), `pointers` `{name: index}` (index `cells.length` = past-the-end slot, for an exclusive `hi`), `window` `[first, last]` inclusive (cells outside are dimmed; `[4, 3]` = empty; for half-open `[lo, hi)` write `[lo, hi - 1]`), `mark` `[indices]` (highlighted), `vars` `{name: value}` | binary search, two pointers, sliding window, sorting passes, prefix sums |
| `chain` | `nodes` `[{id,label,fields[]}]`, `edges` `[[from,to,label]]`, `active` `[ids]` | linked lists, hash buckets, small trees, call trees of recursion |
| `queue` | `stack`, `pending`, `micro`, `macro`, `output` (string lists) | stack/queue operations, the call stack of recursion |
| `timeline` | `lanes` `[{name, items:[{label, state: idle\|active\|done}]}]` | phases: divide → conquer → combine |
| `tree` | `level` (LeetCode level order, `null` = missing child; key = index) **or** `nodes` `[{id, label, parent?, side?: "L"\|"R"}]` (key = id; no `parent` = a root, several = a forest), `showArray` (level form: the array under the tree), `visited` `[keys]`, `style` `{key: "pruned"\|"end"\|"ghost"}`, `badge` `{key: text}`, `pointers` `{name: key}`, `lists` `{name: [items]}` and `vars` (side panel), `mark` `[keys]`, `active` key | heaps, BSTs, tree recursion (heights, traversals), tries, union-find forests, memoised call trees |
| `graph` | structure once at spec level (below); per step `nodes` `{id: {state?, badge?}}` (state `idle`\|`frontier`\|`current`\|`done`, or `white`\|`grey`\|`black`), `edges` `{"u-v": tree\|relaxed\|rejected\|chosen\|back}`, `lists` and `vars` (side panel: `queue`, `stack`, `heap` as `"A:3"`, `order`), `mark` `[ids]`, `active` id | BFS/DFS, shortest paths, topological sort, components, MST |
| `grid` | `cells` (rows of values, rectangular, ≤ 7×7; `""` = not filled yet), `rowHeads`/`colHeads` (labels; `ε` for the empty prefix), `visited` `[[r,c]]` (shaded), `path` `[[r,c]]` (a line through cell centres), `style` `{"r,c": "pruned"\|"ghost"}`, `rowPtr`/`colPtr` `{name: index}` (pointers on the heads; the row band widens for longer names, so keep them short: 7×7 only fits one-character row names), `lists` and `vars` (side panel), `mark` `[[r,c]]` (hatched), `active` `[r,c]`, `deps` `[[r,c]]` (arrows into `active`) | DP tables (LCS, edit distance, knapsack), grid BFS, flood fill, backtracking boards (N-queens, word search) |

`tree` carries state over: each step lists only what changed. Objects (`badge`, `style`, `pointers`, `lists`, `vars`) merge key by key, arrays (`level`, `nodes`, `visited`, a list) replace whole, and `null` removes a key (`"pointers": { "p": null }`). `mark`, `active` and `deps` last one step, so restate them. A tree has at most 15 nodes and 4 levels in every step; more is a build error, as are an unknown state key and a key in `mark`/`badge`/`pointers`/… that is not a node. A step that changes nothing visible (same state, same `line`) is a warning. A step with no `state` means no change (tree, graph and grid), and every entry of `lists` must be an array.
Example (excerpt: a real stepper has 6–12 steps):
````markdown
::: stepper #03 kind=tree title="Heap push"
```json
{ "steps": [
    { "label": "A min-heap", "line": 1, "state": { "level": [3, 5, 4, 9, 8, 7], "showArray": true } },
    { "label": "Append at the end", "line": 3, "state": { "level": [3, 5, 4, 9, 8, 7, 2], "pointers": { "i": 6 }, "mark": [6] } },
    { "label": "Compare with parent", "line": 6, "state": { "pointers": { "p": 2 }, "mark": [6, 2] } }
  ] }
```
:::
````

`graph` puts the structure next to `steps`, once: `"graph": { "directed": bool, "weighted": bool, "nodes": [{ "id", "label", "x"?, "y"? }], "edges": [[from, to, w?]] }`. `x` is 0–4 and `y` is 0–3 on a coarse grid; give every node `x`/`y` or none (then the nodes sit on a circle). At most 10 nodes and 14 edges; no self-loops or duplicate edges; `w` on every edge exactly when `weighted`. Both `u→v` and `v→u` in a directed graph draw as two curves. Per step it carries over like `tree`: `nodes` merges per node, so `{ "A": { "badge": "3" } }` keeps A's state. `white`, `grey` and `black` (the CLRS colours) draw as `idle`, `frontier` and `done`. In an undirected graph `"u-v"` and `"v-u"` name the same edge. Edge states: `tree` (thick), `relaxed` (dashed, a tentative improvement), `rejected` (faded dots: checked and not used, or removed), `chosen` (thick green: the answer), `back` (long dash: closes a cycle). A node, edge or `mark`/`active` id that is not in `graph` is a build error.
Example (excerpt: a real stepper has 6–12 steps):
````markdown
::: stepper #04 kind=graph title="Dijkstra"
```json
{ "graph": { "directed": true, "weighted": true,
    "nodes": [{ "id": "S", "label": "S", "x": 0, "y": 1 }, { "id": "A", "label": "A", "x": 2, "y": 0 }, { "id": "B", "label": "B", "x": 2, "y": 2 }],
    "edges": [["S", "A", 4], ["S", "B", 1], ["B", "A", 2]] },
  "steps": [
    { "label": "Start", "line": 3, "state": { "nodes": { "S": { "state": "frontier", "badge": "0" }, "A": { "badge": "∞" }, "B": { "badge": "∞" } }, "lists": { "heap": ["S:0"] } } },
    { "label": "Settle S = 0", "line": 11, "state": { "nodes": { "S": { "state": "current" }, "A": { "state": "frontier", "badge": "4" }, "B": { "state": "frontier", "badge": "1" } }, "edges": { "S-A": "relaxed", "S-B": "relaxed" }, "lists": { "heap": ["B:1", "A:4"] } } }
  ] }
```
:::
````

`grid` carries over like `tree`. `active` is the cell being computed, `deps` the cells its value comes from (drawn as arrows into it; `deps` needs `active`), `mark` cells being compared or attacked; all three last one step. Cell states: `visited` (shaded, outlined), `mark` (hatched), `active` (thick outline), `pruned` (dashed and faded: tried and taken back), `ghost` (dashed, dim label: empty or unused). A changed value pops. A grid may fill one row per step once the first 2–3 cells have shown the pattern one cell at a time; the no-change warning still applies. Cells, heads and every `[r,c]`, `style` key and pointer must fit the grid, or the build fails.
Example (excerpt: a real stepper has 6–12 steps):
````markdown
::: stepper #05 kind=grid title="LCS table"
```json
{ "steps": [
    { "label": "Empty prefixes", "line": 3, "state": { "cells": [[0, 0, 0], [0, "", ""], [0, "", ""]], "rowHeads": ["ε", "A", "B"], "colHeads": ["ε", "B", "A"] } },
    { "label": "dp[1][1]: A ≠ B", "line": 8, "state": { "cells": [[0, 0, 0], [0, 0, ""], [0, "", ""]], "rowPtr": { "i": 1 }, "colPtr": { "j": 1 }, "active": [1, 1], "deps": [[0, 1], [1, 0]] } },
    { "label": "dp[1][2]: A = A", "line": 7, "state": { "cells": [[0, 0, 0], [0, 0, 1], [0, "", ""]], "colPtr": { "j": 2 }, "active": [1, 2], "deps": [[0, 1]] } }
  ] }
```
:::
````

### playground: runnable, editable code
````markdown
::: playground #05
What to try: 2–3 concrete edits that change the result.
```js
console.log(binarySearch([1, 3, 5], 5));
```
```output
2
```
:::
````
The `output` fence is optional. When present, the checks compare console output against it **exactly**, so write it by running the code, not from memory. Available in code: `console`, timers, top-level `await`, and the test helpers (below). There's no DOM in `js`/`ts`. The run times out after 3 s.

### exercise: graded
`kind=predict`: the learner types the output.
````markdown
::: exercise #06 kind=predict
What does this print?
```js
console.log([3, 1, 2].sort());
```
```output
[ 1, 2, 3 ]
```
```hint
Default sort compares strings.
```
```explain
Why. Markdown ok.
```
:::
````
Output is formatted like Node's `console.log` (`[ 1, 2, 3 ]`, `{ a: 1 }`, `[ 'a' ]`, `Map(1) { 'k' => 1 }`) but always **on one line**. Node wraps long arrays; the sandbox doesn't. The safe way to write any `output` fence: leave it empty or guess, run `npm run snippets`, and copy the `actual:` line it prints.

`kind=fix` / `kind=complete`: the learner edits the code until the tests pass.
````markdown
::: exercise #07 kind=complete
Implement `lowerBound(a, x)`: the first index with `a[i] >= x`.
```js
function lowerBound(a, x) {
  // TODO
}
```
```js tests
test("finds first of duplicates", () => assert.equal(lowerBound([1, 2, 2, 3], 2), 1));
test("past the end", () => assert.equal(lowerBound([1, 2], 9), 2));
```
```js solution
function lowerBound(a, x) {
  let lo = 0, hi = a.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (a[mid] < x) lo = mid + 1; else hi = mid; }
  return lo;
}
```
```hint
Keep `hi` exclusive: the answer is always in `[lo, hi]`.
```
:::
````
- The unlabelled ```` ```js ```` fence is the starter. It must **fail** the tests.
- ```` ```js solution ```` is the whole starter with the fix applied, and it must **pass** the tests.
- Tests are appended after the learner's code, so they see every top-level name. Available: `test(name, fn)`, `assert(cond, msg)`, `assert.equal(a, b)` (deep), `assert.notEqual`, `assert.throws(fn)`, `assert.rejects(p)`.
- `capped(base, { reads, writes })` wraps an array and counts whole-number index reads when `reads` is given and index writes when `writes` is given (a kind with no cap is not counted and stays 0, so only assert on a kind you capped); the access past a cap throws `over the read budget (C)` / `over the write budget (C)`. `capped.count(a)` returns `{ reads, writes }`. Spread, `slice`, `Array.from` and iteration read through it, so copying the input costs n reads. Always give a cap (`capped(base)` throws). Keep an assert on `capped.count` after the call, because learner code may catch the throw:
  ```js
  test("at most 4 reads per element on a big input", () => {
    const n = 2000;
    const base = Array.from({ length: n }, (_, i) => i * 2);
    const nums = capped(base, { reads: 8000 });
    assert.equal(twoSum(nums, (n - 2) * 2 + (n - 1) * 2), [n - 2, n - 1]);
    assert(capped.count(nums).reads <= 8000, "read " + capped.count(nums).reads + " elements, expected <= 8000");
  });
  ```
- Add one ```` ```hint ```` fence per hint, in order, from a nudge to almost the answer. `explain` is optional.
- For performance claims, test the *count* (instrument a counter), not wall-clock time.

`kind=mcq`: options are a task list, and `[x]` marks the right one(s). Several `[x]` makes it multi-select.
````markdown
::: exercise #08 kind=mcq
`a` has 1,000,000 sorted items. Worst-case comparisons for binary search?
- [ ] ~1,000
- [x] ~20
- [ ] ~500,000
```explain
log2(10^6) ≈ 19.9.
```
:::
````

#### Find-the-bug (AI code review)
The learner reviews code an assistant wrote. They **find** the bug (write an input that breaks it), **fix** it, and say **why** it broke. This is built from the kinds above; there's no special widget.
- **Shape:** one `kind=fix` block with `tag="AI code review"`, followed by one `kind=mcq` that asks why the code broke.
- **Starter:** the AI's code, with a doc comment that states the false assumption and its own `console.log` checks, which pass. Below it: `const counterexample = …;` set to a value that does **not** break the code.
- **Test 1 (find):** the tests hold a private copy of the original (`__ai`) and an oracle. Check the input domain first, then assert that `__ai` and the oracle disagree on `counterexample`. Editing the visible code doesn't help: the test uses its own copy.
- **Hangs:** if the bug can loop forever, make it finite in the tests: a step cap inside `__ai`, or a `valueOf` read counter on the input that throws.
- **Tests 2 and up (fix):** spec tests on the learner's function. Use neutral messages ("wrong on a hidden input"), so a failure doesn't give the counterexample away.
- **Solution:** the fixed code **and** a working `counterexample`, so snippets proves test 1 can pass.
- **The mcq:** its wrong options are other real bugs from the same lesson.

Rules for code that looks AI-written:
- A clean, confident doc comment that **states the false assumption** ("first occurrence", "`>> 1` is a fast floor"). Reading the comment against the code is the skill being trained.
- The AI's own checks are included and **pass**. "Green checks ≠ correct" is half the lesson.
- The bug survives the obvious small inputs and one "big" input. Check this with a probe before writing the prompt.
- Exactly one planted defect, and one the lesson teaches (transfer, not trivia). No syntax tells, odd names or dead code.
- The prompt states the input domain and every bound the tests enforce, like any fix exercise.

Known limits: the why is recognised (mcq), not written. The find → fix → why order isn't enforced. "Show solution" reveals the counterexample.

````markdown
::: exercise #18 kind=fix tag="AI code review"
**Review the AI's code.** An assistant was asked for `firstIndexOf(a, x)`: the index of the **first** occurrence of `x` in a sorted array, or -1, in O(log n). …
1. **Find:** set `counterexample` to `[a, x]`, with `a` sorted ascending, where `firstIndexOf` returns the wrong index.
2. **Fix** `firstIndexOf`.
```js
/**
 * Index of the first occurrence of x in sorted array a, or -1.
 * Binary search, O(log n).
 */
function firstIndexOf(a, x) {
  …
    if (a[mid] === x) return mid;     // found the first match
  …
}

console.log(firstIndexOf([1, 3, 5, 7], 5), firstIndexOf([1, 3, 5, 7], 4), firstIndexOf([2, 2], 2)); // 2 -1 0 ✓

// 1. Find: an input [a, x] where firstIndexOf is wrong
const counterexample = [[], 0];
```
```js tests
const __ai = function (a, x) { … };   // private copy of the original
test("1. find: your input breaks the original", () => {
  assert(Array.isArray(counterexample) && Array.isArray(counterexample[0]), "counterexample must be [array, x]");
  const [a, x] = counterexample;
  assert(a.every((v, i) => i === 0 || a[i - 1] <= v), "a must be sorted ascending");
  assert(__ai(a, x) !== a.indexOf(x), "the original is right on this input");
});
…
```
…
:::
````
Full example: d1b #18–#21.

### recall: spaced-repetition cards
```markdown
::: recall #15
### What invariant does lower-bound binary search keep?
The answer is always in `[lo, hi]`; `hi` is exclusive.

### Time and space of iterative binary search?
O(log n) time, O(1) space.
:::
```
Each `###` line is a question and everything until the next `###` is its answer. Write at least 5 cards, each holding one retrievable fact. Questions must stand alone, so never write "the code above". Only **append** cards, because each card's progress is keyed by its position.

## What a lesson needs (the checks enforce this)

- At least 1 visual (`stepper` or `diagram`), at least 3 exercises (predict → fix/complete → mcq is a good ladder), and 1 `recall` with at least 5 cards.
- A Python bridge (`bridge` block or `[!py]` callout) where the Python idiom differs.
- `goals` in the frontmatter, and every goal tested by at least one exercise.
- Every fact you weren't sure of goes in `sources` or `gaps`. Don't guess quietly.

Self-check before you report. These are the mistakes reviews actually catch:
- Every goal has an exercise where the learner **writes** the code (fix/complete), not just a predict or mcq.
- A fix/complete prompt states every bound its tests enforce ("≤ 11 reads for 1024 items").
- Every stepper step follows from the code and the previous state: no assignment happens only in a note, and `line` points at the line that caused the change.
- Every edit a playground suggests actually changes the output. Run it to confirm.
- When a concept explains why something fails, it gives the general mechanism, not one special case.
- Tests reject *every* wrong approach, not just the starter's. Spying on one built-in (`includes`) lets `findIndex` or a hand loop through. Cap element reads with `capped()` instead. **Prove every counted cap** (any test capping the reads, writes or steps of the learner's solution, e.g. a `Proxy` or `valueOf` counter; not tests that check which built-in was called, nor a find-the-bug `__ai` hang guard):
  - Three wrong solutions must each **fail on the cap**: **brute force** (a linear scan where binary search is asked), **copy then brute force** (spread, `slice` or `Array.from` the input, then scan the copy), **correct but wasteful** (the right answer over budget, e.g. reading `a[mid]` twice per step).
  - The reference and one other correct solution must pass (next item).
  - Copying must be counted: `capped()` already charges a copy as n reads on the original. A `valueOf` or post-reset counter can be dodged by copying first. The `d2b-04` method charge (`reads += 100000` on function/symbol keys) is only for tests that forbid copying ("in place"); those keep their own `Proxy`.
  - To run a version, paste it into the `solution` fence, run `npm run snippets -- <id>`, note the count, and restore the real solution. The last run must be clean.
  - Report one cap-proof line per such exercise (content-author § Report).
- Tests accept *every* correct approach. Avoid numbers past 2^53, where equivalent formulas round differently, and don't assert on the exact helper the solution happens to use.
- Every goal clause is exercised. If a clause can't be (e.g. "string concat"), cut it from the goal rather than leaving it untested.

## Voice

Terse, practitioner, code-forward. No "in this lesson we will". Name things by the term people search for ("lower bound", "loop invariant", "amortized"). Python bridges only where the comparison carries weight. The learner is an experienced Python engineer: skip what programming is, and go deep on *why the algorithm is correct* and *where it bites*.

## Concept map

`assets/concepts.json` names the concepts each lesson teaches, what they need first, and which exercises and cards check them. When you write or change a lesson, update its entries in the same edit as the blocks:

```json
{ "id": "dsa.lower-bound", "title": "Lower bound on a half-open range",
  "summary": "The first index with a[i] >= x on [lo, hi); Python's bisect_left.",
  "prerequisites": ["dsa.binary-search"],
  "taught": [{ "lesson": "d1b", "level": "implementation", "blocks": ["d1b-04", "d1b-05"], "checks": ["d1b-10", "d1b-15#1"] }],
  "misconceptions": [{ "id": "exclusive-hi-minus-one", "belief": "The else branch should be hi = mid - 1.",
    "fix": "mid may be the answer and hi is exclusive, so hi = mid keeps it.", "probes": ["d1b-15#3"] }] }
```
- Ids are `<course>.<slug>` and permanent. A concept from another lesson that isn't written yet gets `{ "lesson": "<id>", "level": …, "planned": true }`; prior knowledge gets `"status": "assumed"` and `taught: []`.
- `level` (`intuition` | `maths` | `implementation`) is what that lesson's checks ask of the learner, not how deep the prose goes.
- One concept = a one-line summary plus at least one check of its own (exercise id or card key `<block>#<i>`), in this lesson or a later one.
- Block numbers and card positions are append-only, because the map points at them.
- `npm run validate` enforces the map: every lesson mapped, every block, check and probe real, prerequisites taught first, no cycles. An exercise or card no concept claims is a warning.

## Checking your work

```bash
npm run build -- d1b         # source errors print as src/…md:LINE
npm run validate             # rendered page contract
npm run snippets -- content/dsa/foundations/d1b-binary-search.html   # runs every playground/exercise in node
```
All three must be clean before you report.
