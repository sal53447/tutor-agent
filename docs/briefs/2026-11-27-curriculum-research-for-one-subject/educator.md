summary: A proposed DSA course with 7 modules and 30 lessons (d1a–d7b). It follows the MIT 6.006 order with the NeetCode pattern layer on top. A warehouse-log search engine grows through every module as the course project. Trees, graphs and DP need 3 new stepper kinds before those modules can be written. The research cost about 30k output and about 1.5M cache-read tokens.

# Educator: DSA curriculum research (#6)

**The question.** Design a DSA course in JavaScript for one experienced Python engineer, continuing d1a/d1b. Deliver the outline, misconceptions, a course project, a concept list for #5, assessment per module, sources and licences, and the token cost. This is a proposal for Pouyan to approve. No lessons were written.

**What the sources agree on, and where I chose.**
- MIT 6.006, Princeton (Sedgewick–Wayne), CLRS and Skiena all use the same backbone: analysis, then linear structures and hashing, sorting, trees and heaps, graphs, then DP and hard problems.
- They differ on two points:
  - Whether to teach balanced-tree internals: CLRS and MIT go deep, Skiena stays shallow. I chose intuition only. An engineer needs to know why a tree balances and what it costs, not red-black rotations.
  - Whether to organise by structure or by interview pattern: NeetCode and the Tech Interview Handbook use patterns such as two pointers, sliding window and monotonic stack. I chose **structure as the spine and patterns as lessons inside it**. The patterns are what transfers to real problems, and the structures are what makes the patterns make sense.
- Skiena's "war stories" and catalogue ("recognise the problem, then look it up") fit a working engineer best. The course ends with recognition practice (d7a), not with more algorithms.

## 1. Course outline

The ids continue the `d<module><letter>` scheme. ✓ means the lesson exists. **New kind** means the lesson needs a site-builder card first (see "What it costs" at the end).

| id | lesson | prerequisites | goal: after it the learner can… |
|---|---|---|---|
| **M1 Foundations** | | | |
| d1a ✓ | Big-O by counting operations | – | count a loop nest into a Big-O class and spot the hidden O(n) in JS built-ins |
| d1b ✓ | Binary search and its invariant | d1a | write lower bound / exact search from a stated invariant, and binary-search an answer |
| d1c | Recursion and the call stack | d1a | trace a recursion on the stack, write base case + progress, and convert deep recursion to a loop (the JS stack overflows at about 12k frames) |
| d1d | Testing against an oracle | d1b | test a fast function against a slow obviously-correct one on random inputs, and shrink a failing case. Every later exercise and find-the-bug relies on this |
| **M2 Hashing and linear structures** | | | |
| d2a | Hash maps and sets | d1a | use Map/Set for counting, grouping and dedupe; explain collisions and load factor; key by a value, not by identity |
| d2b | Two pointers and sliding window | d1b, d2a | turn an O(n²) pair or substring scan into O(n) with a stated window invariant |
| d2c | Prefix sums and difference arrays | d2b | answer range-sum and range-update queries in O(1) after O(n) prep |
| d2d | Linked lists | d1c | reverse a list, find a cycle (fast/slow) and splice with a sentinel, without losing nodes |
| d2e | Stacks, queues and the monotonic stack | d2d | build an O(1) queue in JS (ring buffer, not `shift`) and solve next-greater-element with a monotonic stack |
| d2f | LRU cache | d2a, d2d | build an O(1) LRU from a hash map and a doubly linked list, and say why JS `Map` insertion order also works |
| **M3 Sorting and divide and conquer** | | | |
| d3a | Sorting in JS: comparators, stability, insertion sort | d1a | write a correct comparator, rely on `sort` being stable (ES2019+), and know when insertion sort wins |
| d3b | Merge sort and recurrences | d1c, d3a | write merge sort and solve T(n)=2T(n/2)+n by the recursion tree / Master theorem (needs #3 KaTeX) |
| d3c | Quicksort, partitioning and quickselect | d3b | partition with an invariant, explain the O(n²) worst case and why a random pivot avoids it, and find the k-th element in expected O(n) |
| d3d | The n log n lower bound and linear sorts | d3b | explain why comparison sorting is Ω(n log n), and use counting/radix sort when keys are small integers |
| **M4 Trees and priority queues** (new kind: tree) | | | |
| d4a | Binary trees and traversals | d1c, d2e | write pre/in/post-order traversals, both recursive and iterative, plus level order with a queue |
| d4b | Binary search trees and balance | d4a, d1b | search, insert and delete in a BST, show how sorted input degrades it to O(n), and explain what balancing buys (intuition only) |
| d4c | Heaps and priority queues | d4a | implement a binary heap (JS has none), heapify in O(n), and get top-k / a k-way merge in O(n log k) |
| d4d | Tries | d4a, d2a | build a trie for prefix search and autocomplete, and weigh it against a sorted array + binary search |
| **M5 Graphs** (new kind: graph) | | | |
| d5a | Graph representations and BFS | d2e, d2a | choose adjacency list vs matrix vs grid, and get unweighted shortest paths with BFS |
| d5b | DFS, cycles and topological sort | d5a, d1c | detect cycles with three colours and order a dependency graph (Kahn or DFS) |
| d5c | Union-find | d5a | maintain connected components with path compression + union by rank, near O(1) amortized |
| d5d | Dijkstra's shortest paths | d5a, d4c | run Dijkstra with your heap, explain why negative edges break it, and know Bellman-Ford exists |
| d5e | Minimum spanning trees (optional) | d5c, d4c | build an MST with Kruskal and explain the cut property |
| **M6 Search and optimisation** (new kind: table for DP) | | | |
| d6a | Backtracking | d1c | enumerate subsets, permutations and constraint solutions, and prune early |
| d6b | Greedy algorithms and intervals | d3a | merge or schedule intervals, and prove a greedy choice with an exchange argument, or find the counterexample |
| d6c | Dynamic programming I: memo to table | d6a | turn an exponential recursion into a memo, then a bottom-up table (coin change, house robber) |
| d6d | Dynamic programming II: 2-D tables | d6c | define state and transition for edit distance, LCS and 0/1 knapsack, and rebuild the solution from the table |
| d6e | When no fast algorithm exists | d6d, d6b | recognise NP-hard shapes (bin packing, TSP, knapsack) and choose a heuristic, an approximation or a solver instead |
| **M7 Putting it together** | | | |
| d7a | Recognise the pattern | all | given an unseen problem, name the structure or pattern and its cost before coding (interleaved, mixed practice) |
| d7b | Numbers and bits in JS (optional) | d1b | work safely around 2^53, 32-bit `>>`/`>>>` and BigInt, and use bitmask tricks (subset enumeration) |

That is 30 lessons, 2 of them done and 2 optional. Two choices to check:
- d1d comes early on purpose. It is the bridge from "I write tests" to "I prove an algorithm with an oracle", and find-the-bug (#9) depends on it.
- Recursion (d1c) comes after binary search only because d1b already exists. Nothing in d1b needs recursion.

## 2. Common misconceptions per module

The JS facts marked † were run in node 24 (lab `jsfacts.mjs`).

- **M1**
  - "O(n) is always slower than O(n log n) in practice": the constants and n matter.
  - "Big-O is the worst case": it is a bound, and you pick which case it bounds.
  - "Recursion is elegant, so it's fine": the JS stack overflows at about 12.5k frames†, with no tail-call optimisation in V8.
  - "Passing the examples means it's correct": d1d answers this one.
- **M2**
  - "A hash lookup is O(1) always": that is the average, and the hash has to be computed.
  - "`Map` with array keys works like Python tuple keys": `m.get([1,2])` returns `undefined`†, because keys are compared by identity, and an object key coerces to the string `"1,2"`†.
  - "`arr.shift()` is a cheap dequeue": 100k shifts took 575 ms†, so each one is O(n).
  - "The window shrinks when the condition breaks": often it must shrink *while* it is broken.
  - Losing the `next` pointer before you re-link it.
- **M3**
  - "`[10,9,1,100].sort()` sorts numbers": it gives `[1,10,100,9]`†.
  - "A comparator can return a boolean": `(a,b)=>a>b` left a 13-element array unsorted†.
  - "Quicksort is O(n log n)": only expected, and it is O(n²) on sorted input with a naive pivot.
  - "Merge sort's space is O(log n)": it is O(n) for arrays.
  - "Nothing can beat n log n": counting and radix sort can.
- **M4**
  - "A BST is O(log n)": only when it is balanced, and inserting sorted keys builds a list.
  - "A heap is sorted": only the parent ≤ child order holds.
  - "Building a heap is O(n log n)": bottom-up heapify is O(n).
  - "Inorder = BFS".
  - "A trie is always smaller than a set of strings".
- **M5**
  - "DFS finds shortest paths".
  - "Dijkstra works with negative edges".
  - Marking a node visited when it is popped instead of when it is pushed, which re-queues it and can blow up the queue.
  - "A visited set is enough for cycle detection in a directed graph": it also needs the on-stack state.
  - "An adjacency matrix is the default": it is O(V²) space.
- **M6**
  - "Greedy that works on the examples is correct": you need an exchange argument or a counterexample.
  - "DP = memoisation": it starts with defining the state, and memoisation is one way to evaluate it.
  - "A DP table must be 2-D / full size": often one row is enough.
  - "NP-hard means impossible": it means no known polynomial algorithm, and small n, heuristics and solvers still work.
- **M7**
  - Pattern-matching on surface words: "it says *subarray*, so sliding window", even when values can be negative and the window invariant fails.

## 3. Course project: `wlog`, a search engine over a warehouse log

This builds on the portal idea, set in Pouyan's domain. The input is a generated 50,000-line WMS event log:
`2026-03-02T06:14:09Z PICK sku=A-10432 loc=03-12-B qty=4 user=u17 order=O-88213`.
The learner builds one JS module, milestone by milestone. Each milestone is a `kind=complete` exercise with tests and a timing assertion through counted reads, so speed is graded without wall-clock time. The log generator is seeded, so tests are deterministic.

| after | milestone | the question it answers |
|---|---|---|
| M1 | naive `grep(log, term)`, and an oracle + random-query harness for every later milestone (d1d) | "find lines with sku A-10432": O(n·m), the baseline |
| M1 | time-range query on the time-sorted log with lower/upper bound (d1b) | "events between 06:00 and 06:15" in O(log n + k) |
| M2 | hash index `field=value → line ids` (d2a); events-per-minute spikes with a sliding window (d2b); cumulative picks with prefix sums (d2c) | "all PICKs by u17"; "where did throughput drop?" |
| M2 | LRU cache in front of the query function (d2f) | repeated dashboard queries |
| M3 | inverted index: sorted posting lists, AND/OR queries by merging with two pointers (d3b) | "PICK AND loc=03-*" |
| M4 | top-k busiest SKUs with a heap (d4c); location/SKU autocomplete with a trie (d4d) | "top 10 SKUs today"; typing `03-1` suggests locations |
| M5 | pallet movement graph (loc → loc edges from MOVE events): BFS route, cycle check, Dijkstra on walking distance | "how did pallet P-5 get here?"; "shortest pick path" |
| M6 | "did you mean" for misspelled SKUs with edit distance (d6d); pick-batch grouping as a knapsack/greedy heuristic (d6e) | `A-10423` → `A-10432` |

The project grows inside one file across lessons. Today the format has no cross-lesson code (each exercise is self-contained). Workable option: each milestone's starter includes the earlier milestones' reference solutions, so nothing new is needed now. The open risk is a "my project" view that keeps the learner's own code. That is a site-builder question, not needed for the pilot.

## 4. Draft concept list (input for #5)

The level column says what the course asks at that concept: **I** intuition, **M** maths/proof, **Impl** implementation. Ids are `dsa.<name>`, so other topics can reference them.

| concept id | prerequisites | level | lesson |
|---|---|---|---|
| dsa.op-counting | – | M | d1a |
| dsa.big-o-classes | dsa.op-counting | I | d1a |
| dsa.amortized-cost | dsa.big-o-classes | M | d1a, d2a |
| dsa.js-builtin-costs | dsa.big-o-classes | Impl | d1a, d2e |
| dsa.loop-invariant | – | M | d1b |
| dsa.binary-search | dsa.loop-invariant | Impl | d1b |
| dsa.search-on-answer | dsa.binary-search | I | d1b |
| dsa.recursion | – | Impl | d1c |
| dsa.oracle-testing | dsa.binary-search | Impl | d1d |
| dsa.hashing | dsa.amortized-cost | I | d2a |
| dsa.map-set-keys-js | dsa.hashing | Impl | d2a |
| dsa.two-pointers | dsa.loop-invariant | Impl | d2b |
| dsa.sliding-window | dsa.two-pointers, dsa.hashing | Impl | d2b |
| dsa.prefix-sums | dsa.op-counting | Impl | d2c |
| dsa.linked-list | dsa.recursion | Impl | d2d |
| dsa.stack-queue | dsa.linked-list | Impl | d2e |
| dsa.monotonic-stack | dsa.stack-queue | Impl | d2e |
| dsa.lru-cache | dsa.hashing, dsa.linked-list | Impl | d2f |
| dsa.comparator-stability | – | Impl | d3a |
| dsa.recurrences | dsa.recursion | M | d3b |
| dsa.merge-sort | dsa.recurrences | Impl | d3b |
| dsa.partition-quicksort | dsa.loop-invariant, dsa.recurrences | Impl | d3c |
| dsa.sorting-lower-bound | dsa.merge-sort | M | d3d |
| dsa.tree-traversal | dsa.recursion, dsa.stack-queue | Impl | d4a |
| dsa.bst | dsa.tree-traversal, dsa.binary-search | Impl | d4b |
| dsa.balance | dsa.bst | I | d4b |
| dsa.heap | dsa.tree-traversal | Impl | d4c |
| dsa.trie | dsa.tree-traversal, dsa.hashing | Impl | d4d |
| dsa.graph-repr | dsa.hashing | I | d5a |
| dsa.bfs | dsa.graph-repr, dsa.stack-queue | Impl | d5a |
| dsa.dfs-toposort | dsa.bfs, dsa.recursion | Impl | d5b |
| dsa.union-find | dsa.graph-repr, dsa.amortized-cost | Impl | d5c |
| dsa.dijkstra | dsa.bfs, dsa.heap | Impl | d5d |
| dsa.mst | dsa.union-find, dsa.heap | M | d5e |
| dsa.backtracking | dsa.recursion | Impl | d6a |
| dsa.greedy-exchange | dsa.comparator-stability | M | d6b |
| dsa.dp-state | dsa.backtracking | M | d6c |
| dsa.dp-table-2d | dsa.dp-state | Impl | d6d |
| dsa.np-hard-recognition | dsa.dp-table-2d, dsa.greedy-exchange | I | d6e |
| dsa.pattern-recognition | (all above) | I | d7a |
| dsa.js-number-bits | dsa.binary-search | Impl | d7b |

Two notes for #5:
- One concept often has two levels: amortized cost is I in d1a and M in d2a. The format should allow a level per (concept, lesson) pair, not one level per concept.
- The misconceptions in section 2 should attach to concept ids.

## 5. Assessment per module

Every lesson keeps today's mix: predict, complete/fix with counted-reads tests, mcq, recall. Per module:

| module | main graded evidence | find-the-bug (#9 pattern: AI code + counterexample) | other |
|---|---|---|---|
| M1 | counted-reads complexity tests; d1d: write the oracle harness yourself | yes, already piloted in d1b (#18, #20). The d1d harness is the tool for finding counterexamples | predict the Big-O of a given loop |
| M2 | `complete` with O(n) read budgets | strong fit: AI sliding window that shrinks once instead of while; AI `Map` keyed by arrays | "which structure?" mcq |
| M3 | implement merge sort / partition | strong fit: boolean comparator, Lomuto partition on all-equal keys (O(n²)) | recurrence → class (KaTeX, #3) |
| M4 | build a heap and pass the property tests | AI BST delete that loses a subtree; heap sift-down picking the wrong child | predict a traversal order (tree stepper) |
| M5 | BFS/Dijkstra against an oracle on random graphs | AI BFS that marks visited on pop; Dijkstra fed a negative edge | "draw the next frontier" predict |
| M6 | DP: write state + transition, the tests check the table | AI greedy coin change (works for 1/5/10, fails for 1/3/4) | prove or refute a greedy (mcq + counterexample input) |
| M7 | a mixed, unlabelled problem set, plus the finished `wlog` (all project tests green) | AI solution reviews: the main assessment form here | timed recall across all modules (spaced) |

Find-the-bug fits best from M2 on, where AI code is plausibly wrong on edge inputs. It works with the existing `kind=fix`. A `kind=bug` widget (#9) becomes worth building once more than about 10 such exercises exist, which happens around M3.

## 6. Sources and licences

| source | used for | licence | can we adapt text/code? |
|---|---|---|---|
| [MIT 6.006 Spring 2020](https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/pages/lecture-notes) (Demaine, Ku, Solomon) | backbone order: 21 lectures, hashing → sorting → trees → graphs → DP | MIT OCW: CC BY-NC-SA 4.0 (the OCW site standard; the search didn't show the page footer, so confirm) | ideas yes; reuse text only with attribution, non-commercial, share-alike |
| [Algorithms 4th ed. / Coursera Part I+II](https://algs4.cs.princeton.edu) (Sedgewick, Wayne) | union-find early, quicksort/partition detail, heap and BST order | book © Pearson; [code GPLv3](https://algs4.cs.princeton.edu/faq) | ideas only; don't copy code (GPL would carry over) |
| CLRS, 4th ed. (MIT Press 2022) | reference for proofs and recurrences | © all rights reserved | cite only |
| Skiena, *Algorithm Design Manual*, 3rd ed. (Springer 2020) | recognise-the-problem framing, NP-hard/heuristics (d6e, d7a) | © Springer; his lecture videos are free to watch | cite only |
| [NeetCode roadmap](https://neetcode.io/roadmap) / [Tech Interview Handbook](https://www.techinterviewhandbook.org/algorithms/study-cheatsheet/) | the pattern layer (two pointers, window, monotonic stack, intervals) and common traps | NeetCode proprietary; TIH repo MIT (per indexes, LICENSE not opened) | NeetCode: ideas only; TIH: adaptable with attribution |
| [Erickson, *Algorithms*](https://jeffe.cs.illinois.edu/teaching/algorithms/) (2019) | backtracking → DP, greedy exchange proofs | CC BY 4.0 (from mirrors of the copyright page; confirm on the PDF) | **yes, with attribution**: best open source to adapt |
| [Morin, *Open Data Structures*](https://opendatastructures.org/) | linked lists, ring-buffer deque, heaps | author's site: CC BY; some catalogues list BY-NC-ND | ideas yes; confirm the edition before reusing text |
| MDN | JS built-in behaviour (`sort`, `Map`, numbers) | CC BY-SA 2.5 (prose), code samples CC0 | cite; samples free |

Licence rule I'd propose: lessons are written fresh. Cite sources in `sources:`. Never paste text or code except from CC BY / CC0 / MIT sources, and then attribute it.

## 7. Tokens spent

- Measured from this session's transcript, up to just before I wrote this brief: 14k output, 101k cache-creation and 1.24M cache-read tokens.
- Writing the brief added about 12k output, so the total is **about 26–30k output and about 1.5M cache-read tokens**.
- It took 5 web searches, no subagents and no lesson runs.
- Most of the cost is context re-read per turn (cache reads), not generation.
- This is cheap next to a lesson pipeline (#10 will have the number). Running the same research for another subject should cost about the same.

## What it costs and the risks (ranked)

- **Blocking for M4–M6**: the format has `array/chain/queue/timeline` steppers only. Trees (M4), graphs (M5) and DP tables (M6) each need a stepper kind: `tree`, `graph`, `grid/table`. That is 3 site-builder cards, to be done before those modules. `chain` can fake small trees, but it can't lay out graphs or show a filling DP table.
- **Important**: d3b needs #3 (KaTeX) for recurrences. Without it, the recurrences are written in plain text, which works but looks rough.
- **Important**: the number of lessons. 28 new lessons at about 3 pipelines at once, after a pilot. Approve module by module: M1 (d1c, d1d) first, then M2.
- **Nice-to-have**: a "my project" view that keeps the learner's `wlog` code across lessons.
- **Judgement, not checked**: placing d1d (oracle testing) before the structures, and keeping balanced trees at intuition level. Both are my call for this learner. Pouyan may want the opposite if his goal is interviews rather than engineering.
- **Question for Pouyan** (worth a question card if the PM agrees): is the goal interview-ready (more NeetCode-style volume in M7) or engineering judgement (more of d6e/d7a and the project)? The outline above leans to engineering.
