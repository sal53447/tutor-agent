summary: Card #19 plan: two text-only tasks, author side (content-format self-check item + content-author report line) and reviewer side (content-reviewer BLOCKING/audit rule + add-lesson hands the author's cap-proof lines to the reviewer), checked by grep acceptance checks, npm test/validate, and a cold read-through.

# Author proves exercise caps: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** content-author proves every counted cap against three wrong solutions and two correct ones and reports it in one line per exercise. content-reviewer blocks when the proof is missing and audits it when present.

**Architecture:** Text edits only, to agent and skill Markdown: `content-format/SKILL.md` (the rule), `content-author.md` (the report), `content-reviewer.md` (the gate) and `add-lesson/SKILL.md` (pass the proof to the reviewer). No code, runtime, build or harness change.

**Tech Stack:** Markdown. Checks: `grep`, `npm test` (vitest), `npm run validate`.

**Spec:** `docs/superpowers/specs/2026-11-28-author-proves-exercise-caps-design.md`

## Global Constraints

- No runtime, build, snippets or harness change. No `capped()` helper (card #29).
- content-format grows by one list item, at most about 8 lines including sub-bullets, replacing the current Proxy item at `.claude/skills/content-format/SKILL.md:316`. It does not add a second item.
- Proof-line format, exactly: `<id>-<NN> cap ≤<N> <reads|writes|steps>: brute <count> ✗ · copy <count> ✗ · wasteful <count> ✗ · ref <count> ✓ · alt <count> ✓`
- Report limit wording: `≤ 13 lines, plus one cap-proof line per capped exercise`.
- Scope of "counted cap": tests counting reads, writes or steps (`Proxy` read/write counters, `valueOf` read counters, step caps in find-the-bug `__ai`). Tests that check which built-in was called are excluded.
- Copy-dodge example cites `d2b-04` (`src/dsa/hashing-linear/d2b-two-pointers.md`, test "linear element reads": `reads += 100000` on function/symbol keys).
- Don't touch `.worktrees/concept-map-format-for-concepts` or commit `content/`.

## Review Focus

1. **Reviewer has no author report.** Today add-lesson step 4 spawns the reviewer with "the brief's goals and the source path" only, so the reviewer would never see a proof line and would block every capped lesson. Fixed in Task 2: add-lesson passes the lines. *(Deviation from the spec, which left add-lesson optional: it is required for option (b) to work.)*
2. **Direct review with no pipeline** ("review d1b", section audits of existing lessons): no author report exists. Expected: the reviewer derives the three wrong versions itself instead of blocking. Task 2 states this.
3. **Revision of an existing lesson** (author adds one capped exercise): proof lines are needed only for capped exercises the author wrote or changed this run. Task 1 states this.
4. **Snippets left with a swapped-in variant.** The author must restore the real solution, and the last snippets run must be clean. Task 1 states it, and the existing "all three must be clean" check catches it.
5. **A variant that "fails" for the wrong reason** (a syntax error, or a wrong answer instead of busting the cap). The count in the line shows this, and the reviewer audit in Task 2 names it: wasteful must fail on the cap, not on correctness.

---

### Task 1: Author side: the rule and the report

**Files:**
- Modify: `.claude/skills/content-format/SKILL.md:316` (self-check item)
- Modify: `.claude/agents/content-author.md:27` (work-order step 5) and `:39-41` (report)

**Interfaces:**
- Produces: the proof-line format (Global Constraints) and the term **cap-proof line**, which Task 2 uses verbatim.

- [ ] **Step 1: Write the acceptance checks and confirm they fail**

```bash
grep -c "copy then brute force" .claude/skills/content-format/SKILL.md          # want 1
grep -c "d2b-04" .claude/skills/content-format/SKILL.md                          # want 1
grep -c "cap-proof line" .claude/agents/content-author.md                         # want ≥2
grep -c "plus one cap-proof line per capped exercise" .claude/agents/content-author.md  # want 1
```
Expected now: every count is 0.

- [ ] **Step 2: Replace the Proxy item in content-format (line 316) with the "prove every counted cap" item**

Keep the existing first sentence ("Tests reject *every* wrong approach … Count element reads through a `Proxy` over the input instead."). Then add, as sub-bullets:
- scope (Global Constraints wording);
- three wrong solutions that must each **fail on the cap**: **brute force** (linear scan where binary search is asked), **copy then brute force** (spread/`slice`/`Array.from`, then scan the copy), **correct but wasteful** (right answer over budget, e.g. `a[mid]` read twice per step);
- the reference plus one other correct solution must pass (point to the "accept every correct approach" item below);
- copying must be counted: count reads on the original, or charge method/iterator access as `d2b-04` does (`reads += 100000` on function/symbol keys); a `valueOf` or post-reset counter can be dodged by copying first;
- how to run a version: paste it into the `solution` fence, `npm run snippets -- <id>`, note the count, restore the real solution; the last run must be clean;
- write a cap-proof line for each such exercise (see content-author § Report).

- [ ] **Step 3: Edit content-author.md**

- Step 5 (line 27): add "including the cap proof: every exercise with a counted cap is run against the three wrong solutions and two correct ones (content-format self-check)".
- Report header: `## Report (≤ 13 lines, plus one cap-proof line per capped exercise)`.
- Report body: add a cap-proof line per capped exercise written or changed in this run, in the Global Constraints format, with the example `d1a-07 cap ≤8000 reads: brute 2.0M ✗ · copy 100k+ ✗ · wasteful 12000 ✗ · ref 4000 ✓ · alt 6000 ✓`, and one sentence: "✗ = tests failed, ✓ = passed; any other outcome means the exercise isn't done." Keep the INDEX.md line as the **last** line.

- [ ] **Step 4: Rerun the acceptance checks**

Expected: 1, 1, ≥2, 1. Also check `git diff --stat .claude/skills/content-format/SKILL.md`: net additions ≤ 8 lines.

- [ ] **Step 5: Commit**

```bash
git add .claude/skills/content-format/SKILL.md .claude/agents/content-author.md
git commit -m "card #19: author proves counted caps against wrong solutions"
```

### Task 2: Reviewer side: the gate and the handoff

**Files:**
- Modify: `.claude/agents/content-reviewer.md:22` (procedure step 5, exercise fairness)
- Modify: `.claude/skills/add-lesson/SKILL.md:42` (step 4, spawning the reviewer)

**Interfaces:**
- Consumes: "cap-proof line" and its format from Task 1.

- [ ] **Step 1: Write the acceptance checks and confirm they fail**

```bash
grep -c "cap-proof line" .claude/agents/content-reviewer.md     # want ≥1
grep -c "cap-proof line" .claude/skills/add-lesson/SKILL.md      # want 1
```
Expected now: 0, 0.

- [ ] **Step 2: Append to reviewer step 5 (at most 2 sentences)**

The content: every exercise with a counted cap needs a cap-proof line in the author's report, and a missing one is BLOCKING. If the line is present, read the tests and check that each named version really is that version, that wasteful fails on the cap and not on correctness, and that copying is counted; write your own versions only if something looks off. With no author report (direct review or audit), run the three wrong versions yourself.

- [ ] **Step 3: Edit add-lesson step 4**

"Spawn it with the brief's goals, the source path, and the author's cap-proof lines (if any)."

- [ ] **Step 4: Rerun the acceptance checks**

Expected: ≥1, 1.

- [ ] **Step 5: Commit**

```bash
git add .claude/agents/content-reviewer.md .claude/skills/add-lesson/SKILL.md
git commit -m "card #19: reviewer gates on cap-proof lines; add-lesson passes them"
```

### Task 3: Verify

- [ ] **Step 1:** `npm test` passes, with the same count as on `main`.
- [ ] **Step 2:** `npm run validate` is clean (nothing under `src/` changed, so this confirms nothing moved).
- [ ] **Step 3: Cold read-through.** Give a fresh subagent only `.claude/skills/content-format/SKILL.md` and `.claude/agents/content-author.md`, and ask it, for `d2b-04`: "Which versions would you run, how, and what line would you report?" Pass: it names all three wrong versions plus ref and alt, describes the solution-fence swap and snippets, and produces a line in the exact format. On a miss, fix the wording and commit.
- [ ] **Step 4:** `git status` is clean, and `git diff main --stat` shows only the four files plus the spec and plan.
