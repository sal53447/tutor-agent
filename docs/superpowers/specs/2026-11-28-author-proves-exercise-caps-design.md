summary: Card #19 design: content-author must prove every counted cap (reads/writes/steps) by running three wrong solutions (brute force, copy-then-brute-force, correct-but-wasteful) and two correct ones, report one proof line per capped exercise, and content-reviewer blocks on a missing line and audits it instead of re-deriving variants; text-only change to three files.

# Author proves exercise caps against wrong solutions (card #19)

Status: for Pouyan's review · 2026-11-28 · branch `author-proves-exercise-caps-agai` · size: small change
Input: [brief](../../briefs/2026-11-28-author-proves-exercise-caps-against-wron/brief.md) (cut 2 of #10's [cost measurement](../../briefs/2026-11-27-measure-the-cost-of-one-lesson-today/brief.md))

## Intent

In #10, about 25% of one lesson's cost was a single review cycle (fix loop + re-review). The cause was counted caps that the author wrote but never tested against wrong solutions, so the reviewer found a brute force that slipped through. If the author proves each cap before reporting, that loop goes away: an estimated ≈63k weighted tokens and 1 min per lesson (≈12%). Coverage stays the same, because the reviewer still checks, against the author's proof.

## Goals

- Every exercise with a counted cap is run against three wrong solutions before the author reports, and each one fails.
- The reference solution and one other correct solution pass the same tests.
- The report carries that proof in a form the reviewer can check in seconds.
- A capped exercise with no proof doesn't get past review.

## Non-goals

- No runtime, build, snippets or harness change. Wrong solutions are run by hand.
- No reusable `capped()` helper. That is card #29.
- No change to how caps are written beyond what the proof needs.
- No change to the re-review rule. Whether to skip the re-review when nothing is BLOCKING gets decided after re-measuring on #16.

## Anti-goals

- The proof turns into ceremony: the author runs versions that don't really try to beat the cap (a "brute force" that is actually the reference) and reports green numbers. The reviewer's check exists to catch this.
- The new text grows content-format by more than one list item and two short lines. The brief asked for one paragraph.

## Approaches

Considered:
1. **Text-only: self-check item + report line + reviewer line** (picked). This is what the brief specifies and the cheapest option. The author runs versions by swapping each one into the `solution` fence.
2. **A `variants` fence that snippets runs automatically.** Stronger proof, but it is a harness change the brief rules out, and it belongs with #29's tooling.
3. **A separate cap-proof checklist file.** It splits the author's spec in two. Subagents already read content-format, so the rule belongs there.

Pouyan picked the reviewer option (b): a missing proof line is BLOCKING, and a present one is audited, not re-derived.

## Design

### 1. `.claude/skills/content-format/SKILL.md`: self-check list

Expand the existing Proxy item (currently line 316, "Tests reject *every* wrong approach…") with a "prove every counted cap" item. Content:

- **Scope:** any test that counts reads, writes or steps: a `Proxy` read/write counter, or a `valueOf` read counter or step cap in find-the-bug `__ai`. Tests that check which built-in was called are out of scope.
- **Run three wrong-but-plausible solutions and confirm each fails:**
  - **brute force**, e.g. a linear scan where binary search is asked;
  - **copy then brute force**: spread, `slice` or `Array.from` the input, then scan the copy;
  - **correct but wasteful**: the right answer over the stated budget, e.g. reading `a[mid]` twice per step.
- **Run the reference solution plus one other correct solution and confirm both pass.** This links to the existing "accept every correct approach" item.
- **Caps must count copying.** A copy that reads through the Proxy is counted, but a cap that counts something else (`valueOf` calls, reads after a reset) can be dodged by copying first. Count reads on the original, or charge method and iterator access heavily, as `d2b-two-pointers.md` #NN does (`reads += 100000` on function/symbol keys).
- **How to run a version:** paste it into the `solution` fence, run `npm run snippets -- <id>`, note the count from the failure message, then put the real solution back. The final run must be clean.

### 2. `.claude/agents/content-author.md`: report

- Work-order step 5 (self-check) names the cap proof explicitly.
- Report section: the limit becomes "≤ 13 lines, plus one cap-proof line per capped exercise". Line format:
  ```
  d1a-07 cap ≤8000 reads: brute 2.0M ✗ · copy 100k+ ✗ · wasteful 12000 ✗ · ref 4000 ✓ · alt 6000 ✓
  ```
  ✗ = tests failed (wanted), ✓ = tests passed (wanted). Any other outcome means the exercise isn't done.

### 3. `.claude/agents/content-reviewer.md`: step 5 (exercise fairness)

Add one or two lines: every exercise with a counted cap needs a cap-proof line in the author's report. A missing line is **BLOCKING**. If the line is there, the reviewer reads the tests and checks that each named version would really do what its name says against them, and that the copy dodge is counted. It doesn't write its own versions unless something looks off.

## Constraints

- #5 (concept map, building in `.worktrees/concept-map-format-for-concepts`) also edits content-format and the pipeline. Whichever merges second rebases. Don't touch its files.
- Don't commit generated `content/` HTML.

## Left to the builder

- Exact wording and placement inside each file, within the size limit above.
- The d2b block id to cite in the copy-dodge example.
- Whether the add-lesson skill needs a matching one-line mention (only if it restates the report format; otherwise leave it).

## Verification

- `npm test` and `npm run validate` are still clean (text-only change; nothing should move).
- A read-through: a subagent that reads only content-format can tell what to run and what to report.
- Effect: re-measure the cost on the next lesson (#16), comparing the fix-loop and re-review tokens with #10's numbers.
