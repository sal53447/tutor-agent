summary: M4–M7 revised for interview-ready. M7 becomes pattern recognition, core bits, 5 timed unlabelled problem sets (opening during the course) and 2 mocks: 42 problems written as plain exercises today. New d4b tree-recursion lesson; balanced trees stay at intuition level. d6e cut, wlog shrinks to 2 optional exercises. Course 30 → 37 lessons. One important site feature (timed exercise) and two small ones; none blocks writing.

# Educator revises M4 and M7 for the interview-ready goal (#17)

Advisor files: [educator.md](educator.md) (educator, the whole answer).
Background: #6 plan ([brief](../2026-11-27-curriculum-research-for-one-subject/brief.md)),
goal chosen in #15: **interview-ready**.

## The answer

The yardstick the educator used: an interview tests recognising the pattern in an unlabelled
statement, reading the constraints, coding it in ~20–25 min, finding edge cases and stating the
cost. The #6 plan taught every pattern but never practised recognition or time pressure
([educator.md, intro](educator.md#educator-m4m7-revised-for-interview-ready-17)).

1. **M7 is rebuilt** ([§1](educator.md#1-m7-timed-unlabelled-problem-sets)):
   - d7a recognise the pattern + read the constraints (no coding, 20 mcqs, the n → target-cost table,
     the interview method). d7b numbers & bits in JS, now **core**.
   - d7c–d7g: problem sets S1–S5, 6 unlabelled interleaved problems each.
   - d7h–d7i: two mock interviews (3 rounds × 2 problems × 45 min).
   - 42 problems, weighted by pattern (hashing, windows, trees, graphs, DP heaviest). With ~60
     in-module exercises the course has ~100 coding problems.
   - **Sets open during the course**, not at the end: S1 after M3, S2 after M4, S3 after M5, S4–S5
     after M6. Reason: interleaved and spaced practice. Evidence is from school maths (Rohrer et al.
     2014); the transfer to coding is the educator's judgement.
   - Set rules for the author: ≥ 4 patterns per set, ≤ 2 from the newest module, ≥ 1 lookalike pair,
     no pattern word anywhere before solving (title, prompt, function name, test names, hint 1).
2. **d4b depth: intuition only, plus one rotation picture**
   ([§2](educator.md#2-d4b-balanced-tree-internals-or-intuition-only)). Interviews ask tree
   *recursion*, not red-black/AVL code. So a **new d4b "tree recursion"** comes first, and the
   BST lesson becomes d4c. It adds validate BST, kth smallest, sorted array → BST, and "JS has no
   TreeMap" with its stand-ins.
3. **d6e cut, wlog shrinks** ([§3](educator.md#3-d6e-and-wlog)). The useful bit of d6e (n ≤ 20 →
   exponential is intended) goes to d7a plus 3 recall cards in d6d. wlog becomes 2 optional applied
   exercises (top-k SKUs with a heap in d4d, "did you mean" with edit distance in d6d). No M1–M3
   lesson has been written with wlog milestones yet (checked: nothing in `src/`), so nothing to undo.
4. **Other M4–M6 changes** ([§4 table](educator.md#4-revised-outline-rows-changed-lessons-only)):
   heaps from memory in ≤ 10 min + two-heap median; trie word search; grids and multi-source BFS in
   d5a; k-stops Dijkstra; meeting rooms with a heap; LIS, word break, grid paths, partition subset in
   DP. Course: 30 → **37 lessons**.

## How problems are graded (no new block type)

Each problem is a plain `::: exercise kind=complete`
([§1, grading](educator.md#how-a-problem-is-graded-with-todays--exercise-block)). The complexity
check is a **read-budget test**: the input array is wrapped in a Proxy that throws after a capped
number of index reads (e.g. 4n). Measured in the lab (node 24, n = 5000): brute-force two-sum fails
in 13 ms, the hash version passes in 5 ms. A counting proxy *without* a cap took 951 ms at n = 2000,
too close to the 3 s timeout, so: always cap. Limit: it separates O(n²) from O(n log n), not
n log n from n.

I checked one claim myself: `scripts/build.mjs` parses any `key=value` on the block line and nothing
rejects unknown keys, so authors can write `budget=20m pattern=hashing` today and the site can use
them later. One trap for the author brief: `tag=` *is* rendered, so it must never carry a pattern
name.

## Site features this needs

| feature | what | weight |
|---|---|---|
| F1 timed exercise | `budget=` countdown; progress records elapsed, hints shown, solution shown; solution locked until the budget ends | important, not blocking: sets can be written first |
| F2 set results | per-pattern weak spots from `pattern=` (or #5's concept ids); tutor uses it for "what next" | nice-to-have, best after #5 |
| F3 `capped()` helper | the read-budget proxy in the test harness instead of pasted into 42 fences | small, nice-to-have |

Tree and graph steppers were already required by M4/M5 (#18); nothing new there.

## Trade-offs and open points

- **Cost.** +7 lessons; a set has ~2× a normal lesson's graded load. Estimate 1.5–2× the per-lesson
  cost from #10 (judgement). **Pilot S1 alone and measure** before writing the rest.
- **Honour system until F1.** A pass after opening the solution counts as solved, so the progress
  page overstates readiness. Fine for one honest learner; F1 fixes it.
- **Leakage through the tutor.** Asked about "S3 #4", the tutor must answer with a hint-1-style
  question first, not the pattern. One line in the tutor agent's instructions; it goes on the S1 card.
- **Judgement, not data:** the per-pattern weights and the ~100-problem total. More volume later =
  S6–S8, the cheapest content to add.
- **Not run yet:** the exercise sketch hasn't been through `npm run snippets`; only its grader idea
  ran. The S1 pilot proves it.

## For the personal PM (cards to create; not done from this pane)

- Update the #6 outline rows / manifest plan to the 37-lesson version when M4 is planned.
- F1 timed exercise (site-builder), F2 set results (after #5), F3 `capped()` helper (small).
- S1 pilot (content-author, after M3 and F3 if it lands first), including the tutor leakage line.
- M4 lesson cards use the d4a–d4e ids from §4 (new d4b, BST → d4c, heaps → d4d, tries → d4e).
