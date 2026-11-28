summary: content-reviewer gate for card #9 (d1b #18–#21 and the content-format find-the-bug subsection): 1 BLOCKING (fixed), 2 NON-BLOCKING (deferred).

# content-reviewer report: d1b find-the-bug exercises (card #9)

Scope: d1b `#18`–`#21`, and `.claude/skills/content-format/SKILL.md` § "Find-the-bug (AI code review)". The reviewer read the source and the implementer's gate results, and ran no tests itself.

## Round 1

**BLOCKING, d1b-18 (fixed).** Test 3 counted raw reads with `reads <= 12`, so it rejected correct O(log n) code.
- The natural closed-range fix (`ans = mid; hi = mid - 1` on a match) reads `a[mid]` twice per iteration, about 17 reads in total, and it failed. The AI original in the same exercise reads it twice per iteration too.
- The implementer's probe found this first, in row 3 of Task 1 Step 4.
- Fix applied: the cap is now `reads <= 22` (2 reads × 11 iterations). The prompt says "at most 22 times on 1024 items (about two reads per iteration)". Final review: a walk-left-from-match fix read only 19 elements on that input, so test 3 now uses runs of 256 (`i >> 8`, x = 3 → 768): walk-left reads 133 and fails, while correct O(log n) fixes read 11–18.

**NON-BLOCKING, d1b-18 (deferred).** Hint 3 steers to the lower-bound fix only. Optionally add a hint for "keep searching left after a match".

**NON-BLOCKING, d1b-19/21 (deferred).** #21's distractors are misconceptions, not bugs from the lesson as content-format asks. That is acceptable for a recognition-only mcq.

Checked and fine:
- #20: the prompt matches the tests on domain and caps.
- #20: `__ai`, `__ref` and `__counted` are correct, and the explain facts hold.
- #18: the starter fails for the intended reason.
- #19: the explain is accurate.
- The SKILL.md subsection matches the shape that was implemented.

Verdict: fix-then-ship.

## Round 2
0 BLOCKING. The reviewer confirmed that the #18 prompt and test 3 both say 22 and that no "12" is left. The 11-read caps in #10 and its neighbour belong to other exercises and are unchanged.
