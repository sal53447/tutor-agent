summary: The content-author runs brute-force, copy-then-brute-force and correct-but-wasteful solutions against every counted cap and reports the counts; saves an estimated ~63k tokens per lesson.

# #19 Author proves exercise caps against wrong solutions

No advisors on this card: the finding and the fix both come from #10's cost measurement
([brief](../2026-11-27-measure-the-cost-of-one-lesson-today/brief.md), cut 2;
[test-engineer](../2026-11-27-measure-the-cost-of-one-lesson-today/test-engineer.md#the-cheapest-cuts)).

## The answer

In the #10 run, about 25% of the lesson cost was one review cycle (fix loop 1 + re-review). The
cause: the author wrote counted caps (read/write budgets through a `Proxy`) but never ran wrong
solutions against them, so the reviewer found caps that let a brute force through. The author
said so itself.

Fix: make the author prove each cap before it reports. Estimated saving ≈63k weighted tokens and
1 min per lesson (≈12%), at no cost to coverage: the reviewer still checks, it just finds less.

## Scope (builder)

1. `.claude/skills/content-format/SKILL.md`, the "Self-check before you report" list: add one item.
   For every exercise whose tests enforce a counted cap (reads, writes, steps), run at least
   these three wrong-but-plausible solutions against the tests and confirm each fails:
   - **brute force** (e.g. a linear scan where binary search is asked),
   - **copy then brute force** (spread/`slice`/`Array.from` the input, then scan the copy, which
     dodges a Proxy that counts only the original),
   - **correct but wasteful** (right answer, over the stated budget: e.g. a double read per step).
   And run the reference solution plus one other correct variant to confirm they pass (the
   "accept every correct approach" rule already there). Write the read counts in the report.
2. `.claude/agents/content-author.md`, the report section: the report lists, per capped exercise,
   the variants run and the count each got (one line each). That is the proof the reviewer reads.
3. Optional, only if it is a line or two: the `content-reviewer` agent checks that line exists
   rather than re-deriving every variant itself.

No runtime, build or harness change. The reusable `capped()` helper is a separate card (#29).

## Trade-offs

- The author spends a few k tokens running the variants; that is far less than one fix loop.
- The "copy then brute force" variant only fails if the cap counts reads of the original before
  the copy is made (a spread reads every element). The paragraph must say so, so the author
  doesn't write a cap that a copy dodges.

## Still open

- Whether this makes the re-review empty is unmeasured (n=1). Re-measure on the next lesson
  (#16) and decide then whether to skip the re-review when there is no BLOCKING finding.
- #5 (concept map, building now) also edits content-format and the add-lesson pipeline. Small
  overlap; whichever merges second rebases.
