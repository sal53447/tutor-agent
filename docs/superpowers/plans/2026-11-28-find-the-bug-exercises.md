summary: Card #9 plan: insert the educator's four find-the-bug blocks (#18–#21) into d1b as written, probe them against likely learner inputs, document the pattern in content-format, gate d1b with content-reviewer, and refresh INDEX.md.

# Find-the-bug exercises in d1b: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** d1b gains two "AI code review" find-the-bug exercise pairs, and `content-format` documents the pattern, with no site change.

**Architecture:** This is content only. Four blocks are copied verbatim from the educator appendix into the lesson source. The existing gates prove them: build, validate, snippets and smoke. A throwaway probe in the scratchpad checks the find-test and fix-test against learner inputs that the snippets gate doesn't try. `content-reviewer` is the quality gate, and `curriculum-indexer` refreshes the index.

**Tech Stack:** Markdown lesson source, `scripts/build.mjs`, node (snippets), Playwright Chromium (smoke).

**Spec:** `docs/superpowers/specs/2026-11-28-find-the-bug-exercises-design.md`

## Global Constraints

- The source text is `docs/briefs/2026-11-27-find-the-bug-exercises-ai-era-assessment/educator.md` § "Appendix: pilot source", copied character for character. Don't use the lab clone's diff (`~/lab/tutor-agent/9/clone`).
- Don't touch `scripts/`, `assets/runtime/` or the validator. Leave `scripts/smoke.mjs` as it is.
- Existing block ids keep their numbers. The new ids are exactly #18, #19, #20 and #21.
- d1b frontmatter (`goals`, `sources`, `gaps`) is unchanged.
- In `assets/manifest.js`, d1b `minutes` goes from `25` to `40`.
- Smoke runs with `CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`.
- Cost discipline: at most one `content-reviewer` run per round, and `content-author` only for BLOCKING findings. Agents read `.md` sources, not the generated HTML.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

The learner inputs most likely to break these exercises that the snippets gate (solution passes, starter fails) never tries:
1. A #20 counterexample of `2 ** 32`, which hangs the original. Test 1 should **pass** quickly because of the step cap, not time out.
2. A #18 counterexample where the original is right by luck (`[[2, 2], 2]`) or the array is unsorted (`[[3, 1, 2], 2]`). Test 1 should **fail** with its domain message or "the original is right".
3. A #20 counterexample outside the domain (`10 ** 16`, `2.5`) or a lucky one (`10 ** 10`). Test 1 should **fail**.
4. A plausible wrong fix for #20, `lo + ((hi - lo) >> 1)`. Test 2 should **fail**. A different correct fix for #18 (a closed range that remembers the match and keeps moving left) should **pass** tests 2 and 3.
5. `Math.floor(Math.sqrt(n))` as the fix for #20 should **pass**. The spec allows it on purpose.

Task 1, Step 4 pins all five.

---

### Task 1: Insert the four blocks into d1b and prove them

**Files:**
- Modify: `src/dsa/foundations/d1b-binary-search.md`. Insert #18 and #19 after the closing `:::` of `::: exercise #10` (currently line 312). Insert #20 and #21 after the closing `:::` of `::: exercise #12` (currently line 396).
- Modify: `assets/manifest.js:32` to change d1b `minutes: 25` to `minutes: 40`.
- Scratch (not committed): `<scratchpad>/probe.mjs`

**Interfaces:**
- Produces: blocks `d1b-18` … `d1b-21` in the built page. Task 2's example and Task 3's review refer to them.

- [ ] **Step 1: Insert the blocks.** Copy `::: exercise #18` through the closing `:::` of `#19` out of the appendix's outer `````markdown fence, and the same for `#20` through `#21`. Insert each pair at the positions above, with one blank line before and after each block. Check that the copy is exact by diffing it against the appendix: extract both spans with `awk` and `diff` them. Expected: no difference.
- [ ] **Step 2: Bump the minutes.** In `assets/manifest.js`, change d1b `minutes: 25` to `minutes: 40`.
- [ ] **Step 3: Run the lesson gates.**
  Run: `npm run validate && npm run snippets -- d1b && CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run smoke -- d1b`
  Expected: validate is clean. Snippets has 0 failures and reports #18 (solution 3/3 pass, starter fails) and #20 (solution 2/2 pass, starter fails); the total for d1b rises by the 4 new checks over the count before the change. Smoke prints "all good".
- [ ] **Step 4: Probe the Review Focus inputs.** Write `<scratchpad>/probe.mjs`. It reads the d1b source and takes the ```` ```js tests ```` fence of #18 and of #20. For each case, it runs the candidate code plus the tests in a `node:vm` context with a 3 s timeout. The context has a minimal `test(name, fn)` that records pass or fail per test name, and an `assert(cond, msg)` / `assert.equal` that throws. The cases (the candidate is the solution's function plus the given `counterexample`, unless the row names a different function):

  | ex | candidate | expected per test |
  |---|---|---|
  | 18 | starter fn, `counterexample = [[2, 2], 2]` | t1 FAIL "the original is right" |
  | 18 | solution fn, `counterexample = [[3, 1, 2], 2]` | t1 FAIL "must be sorted" |
  | 18 | closed range `lo <= hi`, `ans = mid; hi = mid - 1` on a match, `counterexample = [[1, 2, 2, 2, 3], 2]` | t1, t2, t3 PASS |
  | 20 | solution fn, `counterexample = 2 ** 32` | t1 PASS in < 1 s |
  | 20 | solution fn, `counterexample = 10 ** 16` / `2.5` / `10 ** 10` | t1 FAIL (each) |
  | 20 | `mid = lo + ((hi - lo) >> 1)`, `counterexample = 2 ** 31` | t1 PASS, t2 FAIL |
  | 20 | `return Math.floor(Math.sqrt(n))`, `counterexample = 2 ** 31` | t1, t2 PASS |

  Run: `node <scratchpad>/probe.mjs`. Expected: every row matches, and the script exits 0. If a row doesn't match, stop and report it. Don't change the pilot text in this task: a mismatch is a finding for Task 3.
- [ ] **Step 5: Commit.**
  ```bash
  git add src/dsa/foundations/d1b-binary-search.md assets/manifest.js
  git commit -m "d1b: add AI code review find-the-bug exercises #18-#21 (card #9)"
  ```

### Task 2: Document the pattern in content-format

**Files:**
- Modify: `.claude/skills/content-format/SKILL.md`: add a new subsection `#### Find-the-bug (AI code review)` inside `### exercise: graded`, after the `kind=mcq` example and before `### recall`.

**Interfaces:**
- Consumes: d1b #18–#21 from Task 1, which the section names as the full worked example.

- [ ] **Step 1: Write the subsection.** It holds these items, one bullet or short paragraph each, in this order (the content comes from the spec § Design 3):
  1. The shape: a `kind=fix` block with `tag="AI code review"`, followed by a `kind=mcq` that asks why.
  2. The starter: the AI's code, a doc comment that states the false assumption, its own `console.log` checks that pass, and `const counterexample = …;` set to a value that doesn't break the code.
  3. Test 1 (find): a private copy `__ai` of the original and an oracle. It checks the input domain first, then asserts that `__ai` disagrees with the oracle on the learner's counterexample. Editing the visible code doesn't help the learner.
  4. Hangs: made finite in the tests, with a step cap in `__ai` or a `valueOf` read counter that throws.
  5. Tests 2 and up (fix): spec tests with neutral messages ("wrong on a hidden input").
  6. The solution keeps a working `counterexample`, so snippets proves that test 1 can pass.
  7. The mcq's wrong options are other real bugs from the same lesson.
  8. The "looks AI-written" rules, copied from educator.md § "Authoring rules for 'looks AI-written'" (5 bullets).
  9. The known limits: the why is recognised, not written; the order isn't enforced; "Show solution" reveals the counterexample.
  10. A trimmed example: #18's starter and its test 1 only, with `…` for the rest. The section ends with "Full example: d1b #18–#21."

  Keep the file's voice: short sentences, no HTML.
- [ ] **Step 2: Check it.** Run `npm run build`, which must still be clean because skills aren't built. Then `grep -n "Find-the-bug" .claude/skills/content-format/SKILL.md` must show exactly one heading. Read the trimmed example against d1b #18: every name in it (`firstIndexOf`, `counterexample`, `__ai`) must match the lesson.
- [ ] **Step 3: Commit.**
  ```bash
  git add .claude/skills/content-format/SKILL.md
  git commit -m "content-format: document find-the-bug (AI code review) exercises (card #9)"
  ```

### Task 3: content-reviewer gate

**Files:**
- Possibly modify: `src/dsa/foundations/d1b-binary-search.md`, only to fix BLOCKING findings.
- Create: `docs/agents/content-reviewer/reports/9-d1b-find-the-bug.md` with the reviewer's findings as returned. If that folder doesn't exist, put the file next to the plan as `docs/superpowers/plans/2026-11-28-find-the-bug-review.md`.

- [ ] **Step 1: Run `content-reviewer` on d1b.** It has no Skill tool, so tell it to read `.claude/skills/content-format/SKILL.md` directly. Scope the review to blocks #18–#21 and the new content-format subsection. Pass on the spec's calls: #20 accepting `Math.sqrt` is deliberate (spec § "Calls left as they were decided"), and #19 and #21 are recognition-only by design. Have it use `CHROME=…` for smoke. Save its findings to the report file.
- [ ] **Step 2: Handle the findings.**
  - BLOCKING: send them to `content-author` with the findings list, then re-run Task 1 Steps 3–4 and run the reviewer once more.
  - NON-BLOCKING: fix the cheap ones in place (wording, a hint), and list the rest in the report as deferred.
  - Done when the reviewer's last pass has 0 BLOCKING findings.
- [ ] **Step 3: Full check.**
  Run: `CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run check`
  Expected: build, validate, snippets and smoke all clean across every lesson.
- [ ] **Step 4: Commit.**
  ```bash
  git add src/dsa/foundations/d1b-binary-search.md docs/
  git commit -m "card #9: content-reviewer gate for d1b find-the-bug exercises"
  ```

### Task 4: Refresh INDEX.md

**Files:**
- Modify: `INDEX.md` (the d1b entry, line 12)

- [ ] **Step 1: Refresh the index.** Follow `.claude/skills/curriculum-indexer/SKILL.md` for d1b. The d1b summary must mention the AI code review find-the-bug exercises (`firstIndexOf` on duplicates, `isqrt` with `>> 1`). No other entry changes.
- [ ] **Step 2: Verify.** `git diff --stat INDEX.md` touches only the d1b entry. `grep -n "AI code review" INDEX.md` gives one match.
- [ ] **Step 3: Commit.**
  ```bash
  git add INDEX.md
  git commit -m "INDEX: d1b now has AI code review exercises (card #9)"
  ```
