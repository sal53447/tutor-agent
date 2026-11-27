summary: Revised the DSA plan for the interview-ready goal. M7 becomes d7a recognition, core bits, 5 timed unlabelled problem sets and 2 mock interviews (42 problems). Each problem is a plain `kind=complete` exercise that can be written today; a read-budget test fails O(n²) answers fast. d4b stays at intuition level, plus a new tree-recursion lesson. d6e is cut and wlog becomes 2 optional exercises. Timing needs one site feature (`budget=`), but sets can be written before it exists.

# Educator: M4–M7 revised for interview-ready (#17)

**The question.** In #15 Pouyan chose interview-ready over engineering judgement. Revise the #6 plan
([educator.md](../2026-11-27-curriculum-research-for-one-subject/educator.md)) as follows. M7: timed,
unlabelled problem sets by pattern. d4b: decide its depth. d6e and wlog: say whether they shrink.
M4–M6: list the other changes. M1–M3 stay as planned.

**What an interview actually tests** (this is the yardstick for every change below):
1. Recognise the pattern in an unlabelled statement.
2. Read the constraints and know the target complexity.
3. Write a correct solution in ~20–25 min without an IDE's help.
4. Find your own edge cases.
5. State the cost.

The #6 plan already teaches every pattern inside its structure module. What it lacked was (1) and
(3) under time pressure, plus some high-frequency tree/DP shapes. Deep theory (NP-hardness, balancing
internals) and the project are nice for an engineer but are rarely asked.

## 1. M7: timed, unlabelled problem sets

### Shape

| id | lesson | min | what it is |
|---|---|---|---|
| d7a | Recognise the pattern, read the constraints | 40 | No coding. 20 short statements; for each an mcq: "approach + cost". Includes the constraints table (n ≤ 20 → 2ⁿ/backtracking, n ≤ 10³ → n², n ≤ 10⁵ → n log n, n ≤ 10⁹ → log n / math) and the interview method: restate the problem, try examples, give the approach and its cost aloud, code it, test edge cases. Absorbs the d6e content (see §3). |
| d7b | Numbers and bits in JS | 25 | **Now core, not optional**, and shorter: 2⁵³, `>>` vs `>>>`, XOR tricks, bitmask subsets. NeetCode has a Bit Manipulation category, and the JS traps there are real. |
| d7c–d7g | Problem set S1–S5 | ~120 each | 6 problems each, unlabelled, interleaved, one time budget per problem. |
| d7h–d7i | Mock interview 1–2 | 135 each | 3 rounds × 2 problems × 45 min, harder mix, no hints until the round ends (honour system until F1). |

That makes 42 problems in M7. Together with the ~2 writing exercises per module lesson (~60), the
course reaches **~100 coding problems**. That is NeetCode-150-scale minus a third. If Pouyan wants more
volume, add S6–S8 later; sets are the cheapest content to extend. The cheapest volume of all is
LeetCode itself. Our sets are worth building for the interleaving, the JS-specific feedback and the
tracked progress, not for raw count.

### Why interleaved, and why sets start before M7

The modules already give blocked practice (one pattern per lesson). Blocked practice can't teach
recognition, because the lesson title gives the pattern away. Interleaved practice did beat blocked
practice on later tests, also when the problem types looked different (72 % vs 38 %, d = 1.05;
[Rohrer, Dedrick & Burgess 2014](https://link.springer.com/article/10.3758/s13423-014-0588-3), a
classroom RCT in maths that met
[WWC standards](https://ies.ed.gov/ncee/WWC/Study/80702)). The transfer to coding problems is my
judgement, not tested.

Spacing helps as well, so **the sets open as the course goes, not all at the end**:

| set | open after | draws from |
|---|---|---|
| S1 | M3 | M1–M3 patterns |
| S2 | M4 | M1–M4 |
| S3 | M5 | M1–M5 |
| S4, S5 | M6 | all |
| Mocks | S5 | all, incl. bits |

They stay in the M7 section of the manifest (no locking exists or is needed). The `study`
skill / tutor points to them ("S1 is open now that M3 is done").

### How many problems per pattern

The weights come from my judgement of interview frequency: hashing, windows, trees, graphs and DP are
the core of every public list (NeetCode 150, Grind 75); tries, union-find and shortest path are rarer.

| pattern | taught in | problems in M7 |
|---|---|---|
| Arrays & hashing | d2a | 4 |
| Two pointers | d2b | 2 |
| Sliding window | d2b | 3 |
| Prefix sums (+ hash) | d2c | 2 |
| Stack / monotonic stack | d2e | 3 |
| Linked list | d2d | 2 |
| Binary search, incl. on the answer | d1b | 3 |
| Sorting / intervals / greedy | d3a, d6b | 3 |
| Tree DFS / BFS | d4a, d4b | 3 |
| BST | d4c | 1 |
| Heap / top-k | d4d | 2 |
| Trie | d4e | 1 |
| Graph BFS/DFS, grids | d5a, d5b | 3 |
| Topological sort | d5b | 1 |
| Union-find | d5c | 1 |
| Shortest path | d5d | 1 |
| Backtracking | d6a | 2 |
| DP 1-D | d6c | 2 |
| DP 2-D | d6d | 2 |
| Bits / math | d7b | 1 |
| **total** | | **42** |

**Rules for each set** (for the content-author brief):
- 6 problems, at least 4 different patterns, at most 2 from the newest module.
- At least 2 problems from patterns not seen in the last two sets (spacing).
- At least **one lookalike pair**: two problems that look the same but need different patterns. For
  example, "longest subarray with sum ≤ k, positives" (window) next to "count subarrays with sum = k,
  negatives allowed" (prefix sum + hash). This is the misconception from #6 M7, practised on purpose.
- Difficulty rises: S1–S2 easy/medium, S3–S5 medium, mocks medium plus one hard per mock.
- **Unlabelled** means no pattern word anywhere the learner looks before solving: not in the lesson
  title ("Problem set 3"), the section intro, the prompt, the function name, the test names
  ("example 1", "case 4") or hint 1. Hint 1 asks about the signal ("what do you need to know about
  every earlier prefix?"). Hint 2 names the pattern. The `explain` fence (shown after a pass) names
  the pattern, its cost and the lookalike trap.
- Problems are written fresh in classic interview shapes. LeetCode statement text is not copied.

### How a problem is graded with today's `::: exercise` block

Each problem is one `kind=complete` exercise. **No new block type is needed.**
- **Prompt** in interview form: statement, 2 examples, a constraints line (`1 ≤ n ≤ 10⁵`), and
  "Budget: 20 min. Aim better than O(n²)." The budget is self-timed until F1 exists.
- **Starter**: the signature only, so it fails the tests as the format requires.
- **Tests**:
  - The examples.
  - 3–5 edge cases (empty, one item, duplicates, negatives, no answer).
  - One **read-budget test**: the input array is wrapped in a Proxy that counts index reads and
    throws past a cap such as 4n.

  I checked this in the lab (`budget2.mjs`, node 24, n = 5000):
  - Brute-force two-sum fails in **13 ms** with "read budget 20000 exceeded: aim for O(n)".
  - The hash version passes in 5 ms.
  - Without the cap (`budget.mjs`), the counted brute force took 951 ms at n = 2000, too close to the
    3 s sandbox timeout. **Always cap, never just count.**

  Limit: a read budget separates O(n²) from O(n)/O(n log n). It cannot tell n log n from n (`[...a].sort()`
  reads n through the proxy). That matches what interviewers usually ask ("better than n²"). The rare
  "must be O(n)" problem states it in the prompt and checks it in `explain`.
- **Solution** and **explain** as today; snippets proves the solution passes.

Sketch (not run through the build; the grader idea is the part I verified):
````markdown
::: exercise #03 kind=complete budget=20m pattern=hashing
Given `nums` and `target`, return indices `[i, j]` (i < j) with `nums[i] + nums[j] === target`, or `null`.
Constraints: 2 ≤ n ≤ 10⁵. Budget: 20 min. Aim better than O(n²).
```js
function pairIndices(nums, target) {}
```
```js tests
const capped = (a, cap) => { let r = 0; return new Proxy(a, { get(t, k, rcv) {
  if (typeof k === "string" && /^\d+$/.test(k) && ++r > cap) throw new Error(`read budget ${cap} exceeded: aim for O(n)`);
  return Reflect.get(t, k, rcv); } }); };
test("example 1", () => assert.equal(pairIndices([2, 7, 11, 15], 9), [0, 1]));
test("case 2", () => assert.equal(pairIndices([3, 3], 6), [0, 1]));
test("case 3", () => assert.equal(pairIndices([1, 2], 7), null));
test("large input", () => { const a = Array.from({ length: 5000 }, (_, i) => i * 2);
  assert.equal(pairIndices(capped(a, 20000), 19994), [4998, 4999]); });
```
...solution, hint ×2, explain
:::
````
`budget=` and `pattern=` are ignored by today's build (`scripts/build.mjs:84` reads any `key=value`
and only uses `kind`/`mode`). I read this in the code but didn't build it. So authors can write them
now, and F1/F2 can use them later without touching the sources.

**What today's block can't do** (ranked):
- **Important, F1 "timed exercise"**:
  - `budget=` shows a countdown.
  - Progress records `elapsed`, `hintsShown` and `solutionShown` next to `passed/attempts`.
    Today `recordBlock` keeps only `passed` and `attempts`, so a pass with the solution open looks
    the same as an unaided pass.
  - "Show solution" stays locked until the budget runs out. Today it unlocks after one attempt.

  Without F1, "timed" is an honour system and the progress page overstates readiness. Not blocking:
  sets can be written first.
- **Nice-to-have, F2 "set results"**:
  - Per problem: "unaided pass within budget" yes/no.
  - Per pattern: a weak-patterns list from the hidden `pattern=` tag, or better, #5's concept ids.
  - The tutor uses it for "what next".
- **Nice-to-have, F3**: a `capped(arr, cap)` test helper in the harness, so it isn't pasted into
  42 test fences.

## 2. d4b: balanced-tree internals or intuition only?

**Intuition only, plus one rotation picture.** Reasons:
- The interview tree list asks about depth, diameter, the height-balanced check, same/sub-tree, LCA,
  level order, right side view, validate BST, kth smallest, build from traversals, max path sum and
  serialize. None of them asks you to implement red-black or AVL balancing. ("Balanced Binary
  Tree" is a height *check*.) That comes from the public NeetCode lists
  ([practice page](https://neetcode.io/practice/practice/neetcode150),
  [category list](https://waggertron.github.io/tech-learning/topics/cs/leetcode-150/)). I didn't
  re-read the official Trees list item by item.
- Red-black/AVL code is the longest case analysis in the course and is almost never asked. Those
  minutes buy more as tree *recursion* practice, which is in almost every tree question.
- One JS-specific point an interview does touch: **JS has no TreeMap / sorted set**. The learner
  should know the stand-ins (sorted array + binary search with O(n) insert, a heap, or a hand-written
  BST) and say so aloud.

So the old "BST and balance" lesson keeps its goal and adds three things: validate a BST, kth
smallest by inorder, and sorted array → balanced BST. It becomes **d4c**, because a new d4b comes first
(next section).

## 3. d6e and wlog

- **d6e is cut as a lesson.** "Recognise NP-hard shapes" rarely comes up in interviews. The part
  that does: "n ≤ 20 means the exponential answer is the intended one". It moves to d7a's
  constraints table, plus 3 recall cards in d6d (NP-hard ≠ impossible; knapsack is pseudo-polynomial;
  TSP/bin packing use heuristics or solvers).
- **wlog shrinks** from a growing project to **2 optional applied exercises**, each self-contained
  with a seeded log generator:
  - top-k busiest SKUs with a heap (d4d);
  - "did you mean" SKU with edit distance (d6d).

  If the M1–M3 milestones are already written into those briefs, they may stay, since M1–M3 are
  unchanged. Dropped: trie autocomplete, the pallet graph, batch knapsack, the cross-lesson project
  and the "my project" view (no card needed). wlog is no longer part of the M7 assessment; the sets
  replace it.
- Find-the-bug (#9) stays inside the modules as planned. It is no longer M7's main assessment.

## 4. Revised outline rows (changed lessons only)

None of M4–M7 exists yet, so the ids can be reassigned freely.

| id | lesson | prereq | goal: after it the learner can… | change |
|---|---|---|---|---|
| **M4** | | | | |
| d4a | Binary trees and traversals | d1c, d2e | write pre/in/post-order (recursive and iterative) and level order with a queue | unchanged |
| d4b | **Tree recursion: return what the parent needs** | d4a | solve depth, diameter, height-balanced check, path sum, LCA and right-side view with one post-order function that returns a value (or a pair) up the tree, and build a tree from preorder + inorder | **new**. It is the most common interview tree shape |
| d4c | BSTs and balance | d4b, d1b | search/insert/delete, validate a BST (bounds, not parent-only), kth smallest by inorder, sorted array → balanced BST; explain sorted-insert degradation and what a rotation buys (one picture, no RB/AVL code); name JS's missing TreeMap and the stand-ins | was d4b; intuition kept, interview problems added |
| d4d | Heaps and priority queues | d4a | **write a MinHeap with a comparator from memory in ≤ 10 min** (JS has none), heapify in O(n), top-k, k-way merge, running median with two heaps | was d4c; adds two heaps and the from-memory goal |
| d4e | Tries | d4a, d2a | implement insert/search/startsWith in ≤ 10 min, and use a trie to prune a grid word search | was d4d; adds the timed goal and word search |
| **M5** | | | | |
| d5a | Graph representations and BFS | d2e, d2a | choose the representation, BFS shortest paths, **grids as graphs (islands), multi-source BFS, implicit graphs (word ladder)** | grids and multi-source added |
| d5d | Dijkstra's shortest paths | d5a, d4d | as before, plus the "at most k edges" variant via Bellman-Ford-style relaxation | k-stops variant added; prereq id updated |
| d5e | MST (optional) | d5c, d4d | unchanged | prereq id only |
| **M6** | | | | |
| d6a | Backtracking | d1c | the choose/explore/unchoose template for subsets, permutations, combination sum, N-queens and **grid word search** | grid search added |
| d6b | Greedy and intervals | d3a, d4d | merge/insert intervals, non-overlapping count, **meeting rooms with a heap**, and prove or refute a greedy | heap problem added; new prereq d4d |
| d6c | DP I: memo to table | d6a | state → transition → base → order, on climbing stairs, house robber, coin change, **LIS (n²), word break** | LIS and word break added |
| d6d | DP II: 2-D tables | d6c | **grid paths**, LCS, edit distance, 0/1 knapsack and **partition equal subset**; rebuild the answer from the table | two problems and 3 NP-hard recall cards added |
| ~~d6e~~ | ~~When no fast algorithm exists~~ | | | **cut**; content to d7a and d6d |
| **M7** | | | | |
| d7a | Recognise the pattern, read the constraints | all | name the pattern and target cost for an unseen statement, and run the interview method | constraints table and method added |
| d7b | Numbers and bits in JS | d1b | as #6, shorter | optional → core |
| d7c–d7g | Problem sets S1–S5 | see the opening table | solve 6 unlabelled, interleaved problems, each within its budget | **new** |
| d7h–d7i | Mock interviews 1–2 | S5 | solve 2 problems per 45-min round, 3 rounds, no hints during a round | **new** |

M5 d5b/d5c are unchanged. The course goes from 30 to **37 lessons**: +1 d4b, −1 d6e, +7 M7.

## 5. Which changes need a new site feature

| change | feature | status |
|---|---|---|
| d4b tree recursion | `tree` stepper | already required by M4 in #6, no new need |
| M5 grids | `graph` stepper; a grid can be faked with `array` rows | as in #6 |
| Timed sets and mocks | **F1 timed exercise** (`budget=`, elapsed/hints/solution in progress, solution locked until the budget ends) | new card; important; sets can be written first |
| Per-pattern readiness | **F2 set results / weak patterns** (`pattern=` or #5 concept ids) | new card; nice-to-have; best after #5 |
| Read-budget grader | F3 `capped()` test helper | new card, small; nice-to-have (inlining works today) |
| Everything else (cut d6e, wlog shrink, added problems, d7a mcqs) | none | today's format |

## What it costs and the open risks

- **Cost.** 7 more lessons, and each set has 6 graded problems: about twice a normal lesson's graded
  load. Estimate a set at ~1.5–2× the per-lesson cost measured in #10 (judgement). Pilot S1 alone
  first and measure it, as with any lesson.
- **Risk: leakage.** The tutor and INDEX.md will describe sets by pattern. The learner doesn't read
  INDEX, but if he asks the tutor "help with S3 #4", its first answer must be a hint 1-style
  question. That is one line for the tutor agent's instructions, and it belongs in the set card.
- **Risk: self-timing.** Until F1, a pass after opening the solution counts as solved. Fine for a
  single honest learner, but the progress page then overstates readiness.
- **Unsure.** The per-pattern weights and the ~100-problem total are judgement, not data. The
  interleaving evidence is from school maths, not coding interviews.
- **Not checked.** The exercise sketch above has not been through `npm run snippets`. Only its
  grader idea ran (lab `budget2.mjs`).
