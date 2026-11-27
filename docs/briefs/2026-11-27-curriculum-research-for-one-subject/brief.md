summary: The DSA course plan is ready for approval: 7 modules, 30 lessons (d1a–d7b), with a warehouse-log search engine as the project that runs through the course. Modules M1–M3 can be written with today's format. M4–M6 first need three new stepper kinds (tree, graph, table). The research cost about 30k output tokens.

# Curriculum research: DSA in JavaScript (#6)

Advisor files: [educator.md](educator.md) (the only advisor on this card).
Lab report: [docs/agents/educator/reports/6-dsa-curriculum.md](../../agents/educator/reports/6-dsa-curriculum.md).

## The answer

Pouyan retargeted this card from "research the next subject" to "plan the DSA course". The educator
delivered all six parts asked for:

| asked for | where | in one line |
|---|---|---|
| 1. Course outline | [educator §1](educator.md#1-course-outline) | 7 modules, 30 lessons: d1a/d1b exist, 26 new, 2 optional (d5e MST, d7b numbers and bits). Every lesson has its prerequisites and a "can do after" goal. |
| 2. Misconceptions | [educator §2](educator.md#2-common-misconceptions-per-module) | 3–5 per module. The JS ones were run in node 24 (default `sort` is lexicographic, a boolean comparator leaves the array unsorted, `Map` misses array keys, `shift()` is O(n), the stack overflows at about 12.5k frames). |
| 3. Course project | [educator §3](educator.md#3-course-project-wlog-a-search-engine-over-a-warehouse-log) | `wlog`: a search engine over a generated 50,000-line WMS event log, in 8 milestones from naive grep to "did you mean" with edit distance. Set in Pouyan's own domain. |
| 4. Concept list for #5 | [educator §4](educator.md#4-draft-concept-list-input-for-5) | 41 concepts `dsa.<name>` with prerequisites and a level (intuition / maths / implementation). |
| 5. Assessment per module | [educator §5](educator.md#5-assessment-per-module) | Today's exercise mix, graded by counted reads. Find-the-bug from M2 on. M7 is mostly reviewing AI solutions plus the finished `wlog`. |
| 6. Token cost | [educator §7](educator.md#7-tokens-spent) | Measured from the transcript: about 26–30k output and 1.5M cache-read tokens, 5 web searches, no subagents. Another subject should cost about the same. |

The order follows MIT 6.006 (analysis → hashing and linear structures → sorting → trees → graphs
→ DP), with the interview patterns (two pointers, sliding window, monotonic stack, intervals) as
lessons inside each module. Module by module:

- M1 Foundations: d1a, d1b, recursion, testing against an oracle.
- M2 Hashing and linear structures: 6 lessons, up to an LRU cache.
- M3 Sorting: 4 lessons.
- M4 Trees and heaps: 4 lessons.
- M5 Graphs: 5 lessons.
- M6 Search and optimisation: backtracking, greedy, DP, NP-hard.
- M7: recognise the pattern.

## How I judged it

- The JS facts were measured, not recalled. The educator ran them in node, and they are saved in
  [notes/js-dsa-gotchas-verified.md](../../agents/educator/notes/js-dsa-gotchas-verified.md).
- The token cost is measured from the transcript. Only the cost of writing the brief itself is
  estimated (about 12k output).
- The order and the scope are the educator's own call, and it says so. The two choices that are a
  judgement are:
  - d1d (oracle testing) comes early, before the data structures.
  - Balanced trees are taught at intuition level only.
- Three licences were read from mirrors or indexes, not from the source itself: MIT OCW, Erickson
  and Morin. The proposed rule makes this low risk: write lessons fresh, cite sources, and copy
  only from CC BY / CC0 / MIT sources, with attribution.

## Trade-offs

- **Engineering judgement vs interview prep.** The plan leans to engineering: the warehouse
  project, "when no fast algorithm exists" (d6e), and pattern recognition (d7a). An interview goal
  would want more NeetCode-style volume in M7 and possibly balanced-tree internals.
  **Decided 2026-11-27 (#15): interview-ready.** M1–M3 stay as planned. Before M4 and M7 are
  written, the educator revises them for this goal (see "Still open").
- **Structure spine vs pattern spine.** Organised by structure, with patterns inside. This makes
  the prerequisites clean and fits the concept map (#5). The cost is that patterns are spread over
  several modules, and d7a pulls them back together.
- **The project across lessons.** Today each exercise stands alone. The workaround is that each
  milestone's starter code includes the earlier reference solutions. That works now. A "my
  project" view that keeps the learner's own code would be a later site-builder card.

## What it needs before the lessons can be written

| need | blocks | status |
|---|---|---|
| `tree` stepper kind | M4 (d4a–d4d) | no card yet |
| `graph` stepper kind | M5 (d5a–d5e) | no card yet |
| `table/grid` stepper kind (a DP table filling up) | M6 (d6c–d6d) | no card yet |
| KaTeX for recurrences | d3b (plain text works, but looks rough) | #3, in Ready |
| `kind=bug` widget | worth building at about 10 find-the-bug exercises, around M3 | #9, in Ready |
| Level per (concept, lesson) pair, misconceptions tied to concept ids | the concept-map format | input for #5 |
| A "my project" view for `wlog` | nice to have | no card yet |

## Suggested next steps (for the personal PM)

1. Pouyan approves the outline module by module. M1 (d1c, d1d) first, as the pilot, measured
   against the per-lesson cost from #10. Then M2. That respects the cost rule: one pilot, then at
   most 3 pipelines at once.
2. Open three site-builder cards (tree, graph, table steppers). They are needed by M4, so they are
   not urgent while M1–M3 are being written.
3. Give [educator §4](educator.md#4-draft-concept-list-input-for-5) to #5 as its starting data.

## Still open

- **Goal decided: interview-ready** (#15). What [educator.md](educator.md) says this changes:
  - M7 gets NeetCode-style volume: timed, unlabelled problem sets by pattern.
  - d4b may teach balanced-tree internals instead of intuition only.
  - d6e and the `wlog` project may shrink in weight.
  This is a revision task for the educator before M4 is written. It doesn't block M1–M3.
- The three licence checks above. They only matter if we decide to adapt text instead of writing
  fresh.
