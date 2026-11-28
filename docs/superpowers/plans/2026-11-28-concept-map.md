summary: Card #5 plan, four tasks: port the PoC checkConcepts with outline-based block types and a per-concept "never checked" error; add assets/concepts.json and validate section 1b; link d1b-18..21; then text edits and final verification.

# Concept Map Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `assets/concepts.json` and have `npm run validate` check it, using the test-engineer's PoC with the brief's "never checked = error" rule.

**Architecture:**
- A pure `checkConcepts(map, lessons, courseIds, factsById)` lives in `scripts/lib/concepts.mjs`.
- validate.mjs section 1b does the I/O: it reads the JSON, builds `factsById` with build.mjs `lessonFacts`, and prints the problems.
- Block types come from `lessonFacts().outline` (`{id, type}` per block), so build.mjs stays unchanged.

**Tech Stack:** Node ESM, vitest. No new dependency.

**Spec:** `docs/superpowers/specs/2026-11-28-concept-map-design.md`

**Sources to copy (read these, don't retype them):**
- `docs/agents/test-engineer/reports/5-artifacts/concepts.mjs`
- `concepts.test.mjs` and `validate-build.diff` from the same folder
- `docs/agents/educator/reports/5-artifacts/concepts.json`

## Global Constraints

- No new dependency. Plain JSON and plain JS.
- Concept ids are permanent, `<course>.<slug>`.
- One parser only: block, exercise and card ids come from build.mjs `lessonFacts`. Do not modify `scripts/build.mjs` or `tests/portal.test.mjs`.
- The concept check adds milliseconds to validate, not seconds (PoC: about 14 ms).
- After this card, validate on main shows exactly one concept warning: sliding window is planned in d2b.
- No other build runs concurrently.

## Review Focus

1. **`concepts.json` is missing or is invalid JSON.** validate reports one error on `assets/concepts.json` and goes on to the page checks; it does not crash. The test goes in Task 2.
2. **A lesson source fails to parse.** Its facts are absent, so the block, check and probe checks for that lesson are skipped. Every other concept is still checked, and there is no throw. The test goes in Task 1.
3. **A concept's checks all sit in a later lesson than its first one.** No error: the rule is per concept, not per entry. The test goes in Task 1.
4. **A concept with planned entries only.** It gets no "never checked" error, because it isn't taught yet. The test goes in Task 1.
5. **A facts object without `outline`** (for example a hand-made fixture). It is treated as a lesson with no blocks: errors, not a TypeError. The test goes in Task 1.

---

### Task 1: `checkConcepts` with outline block types and the per-concept "never checked" error

**Files:**
- Create: `scripts/lib/concepts.mjs` (copy of the PoC `concepts.mjs`, then the edits below)
- Create: `tests/concepts.test.mjs` (copy of the PoC `concepts.test.mjs`, minus the real-file test, which moves to Task 2)

**Interfaces:**
- Produces:
  - `checkConcepts(map, lessons, courseIds, factsById = {}) → { problems: {level: "error"|"warn", msg: string}[], stats: {concepts, assumed, plannedOnly} }`
    - `lessons` is `allLessons()`: ordered, and each lesson has `.id` and `.topic.id`.
    - `factsById[lessonId]` is a `lessonFacts(text, id)` result. It uses `exercises[].id`, `cardKeys` and `outline[]` (`{id, type}`).
  - `CONCEPT_LEVELS = ["intuition", "maths", "implementation"]`.

- [ ] **Step 1: Copy the PoC test file and adapt it**
  - Copy `docs/agents/test-engineer/reports/5-artifacts/concepts.test.mjs` to `tests/concepts.test.mjs`.
  - Delete the test "the repo's concepts.json has no errors…" and the imports only it uses (`readFileSync`, `lessonFacts`, `CURRICULUM`, `allLessons`, `root`).
  - Change the fixture `F` to give `outline` instead of `blockTypes`:

  ```js
  const F = (id) => ({ outline: [{ id: `${id}-01`, type: "concept" }, { id: `${id}-02`, type: "exercise" }, { id: `${id}-03`, type: "recall" }],
    exercises: [{ id: `${id}-02` }], cardKeys: [`${id}-03#0`, `${id}-03#1`] });
  ```

  - In test "(D) …", rename it to `"(D) blocks and checks must exist in that lesson; no blocks is an error"`. Replace its last line (the `warns(...)` "taught but never checked" expectation) with:

  ```js
  expect(warns(run([...both(), C("dsa.z", [], [T("a1", { checks: [] })])])).filter(m => /never checked/.test(m))).toEqual([]);
  ```

- [ ] **Step 2: Add the new tests to the `describe` block**

  ```js
  it("a taught concept with no check in any written lesson is an error", () => {
    expect(errs(run([...both(), C("dsa.z", [], [T("a1", { checks: [] }), T("a2", { checks: [] })])])))
      .toEqual(["concept dsa.z: taught but never checked (no exercise or recall card in any written lesson)"]);
  });
  it("checks may sit in a later lesson than the first one that teaches the concept", () => {
    expect(run([...both(), C("dsa.z", [], [T("a1", { checks: [] }), T("a2")])])).toEqual([]);
  });
  it("planned-only concept: no 'never checked' error", () => {
    expect(errs(run([...both(), C("dsa.z", [], [P("d9z")])]))).toEqual([]);
  });
  it("a lesson whose facts are missing skips its block checks and does not throw", () => {
    const lessons = [L("a1"), L("a2")];
    const ps = checkConcepts({ version: 1, concepts: both() }, lessons, ["dsa"], { a1: F("a1") }).problems;
    expect(errs(ps)).toEqual([]);
  });
  it("facts without outline: blocks reported missing, no TypeError", () => {
    const lessons = [L("a1"), L("a2")];
    const { outline, ...noOutline } = F("a1");
    const ps = checkConcepts({ version: 1, concepts: both() }, lessons, ["dsa"], { a1: noOutline, a2: F("a2") }).problems;
    expect(errs(ps)).toEqual(["concept dsa.x @ a1: block a1-01 is not a block of a1"]);
  });
  ```

  Note: `run()` already defaults `checks` to every item of the lesson, so `both()` is clean.

- [ ] **Step 3: Run the tests and check that they fail**

  Run: `npx vitest run tests/concepts.test.mjs`
  Expected: FAIL with `Cannot find module '../scripts/lib/concepts.mjs'`.

- [ ] **Step 4: Create `scripts/lib/concepts.mjs` from the PoC, with three edits**
  1. Build `blocksOf` from the outline:
     `blocksOf.set(lid, Object.fromEntries((f.outline || []).map(o => [o.id, o.type])))`
     It replaces `f.blockTypes || {}`. Update the header comment to match.
  2. Delete the per-entry line `if (!arr(t, "checks").length) W(...taught but never checked...)`.
  3. In the taught loop, count the checks over the concept's written entries: `checked += arr(t, "checks").length` for every entry that passed the manifest check. After the loop over `ts`, add:
     `if (live && !checked) E(\`concept ${c.id}: taught but never checked (no exercise or recall card in any written lesson)\`)`
     Count before the `if (!factsById[t.lesson]) continue;` line, so a lesson whose facts are missing still counts its listed checks.

- [ ] **Step 5: Run the tests and check that they pass**

  Run: `npx vitest run tests/concepts.test.mjs`
  Expected: PASS. That is 18 ported tests (19 minus the real-file test) plus 5 new ones, 23 in all.

- [ ] **Step 6: Commit**

  ```bash
  git add scripts/lib/concepts.mjs tests/concepts.test.mjs
  git commit -m "concepts: checkConcepts (PoC port), block types from outline, never-checked is an error"
  ```

---

### Task 2: `assets/concepts.json` and validate section 1b

**Files:**
- Create: `assets/concepts.json`. It is a byte-identical copy of `docs/agents/educator/reports/5-artifacts/concepts.json`.
- Modify: `scripts/validate.mjs`. Add two imports at the top, and a section 1b right after the course-metadata loop (before the `styles.css` border check).
- Test: `tests/concepts.test.mjs`. Add the real-file test.

**Interfaces:**
- Consumes: `checkConcepts` and `lessonFacts` (from Task 1 and `scripts/build.mjs`).
- Produces: validate problems with `file: "assets/concepts.json"` and `line: 0`.

- [ ] **Step 1: Add the real-file test** to `tests/concepts.test.mjs`. Use the PoC's original test body, restoring its imports: `readFileSync`, `lessonFacts`, `CURRICULUM`, `allLessons` and `root`.

  ```js
  it("the repo's concepts.json has no errors against the manifest and sources", () => { /* PoC body, unchanged */ });
  ```

- [ ] **Step 2: Run it and check that it fails**

  Run: `npx vitest run tests/concepts.test.mjs -t "repo's concepts.json"`
  Expected: FAIL with ENOENT on `assets/concepts.json`.

- [ ] **Step 3: Copy the file**

  Run: `cp docs/agents/educator/reports/5-artifacts/concepts.json assets/concepts.json`

- [ ] **Step 4: Run it and check that it passes**

  Run: `npx vitest run tests/concepts.test.mjs`
  Expected: PASS, 24 tests.

- [ ] **Step 5: Wire validate**
  - Apply only the `scripts/validate.mjs` hunk of `docs/agents/test-engineer/reports/5-artifacts/validate-build.diff`:
    - the imports `checkConcepts` and `lessonFacts` (build.mjs is already imported for `parseSource`, so merge it into that import);
    - the `// --- 1b. Concept map` block.
  - Place the block after the course-metadata `for` loop.
  - Keep `CONCEPTS_TIMING`. It costs one line and is the only way to re-measure.

- [ ] **Step 6: Check validate's output on the real file**

  Run: `npm run validate 2>&1 | grep concepts.json`
  Expected: 0 errors and exactly these 5 warnings: sliding-window planned in d2b, plus `d1b-18`, `d1b-19`, `d1b-20` and `d1b-21` claimed by no concept. Task 3 removes the four d1b warnings.

- [ ] **Step 7: Check the missing and invalid file cases (Review Focus 1)**
  The educator's artifact is the backup, so restore from it each time: `cp docs/agents/educator/reports/5-artifacts/concepts.json assets/concepts.json`.
  1. Run: `rm assets/concepts.json; npm run validate 2>&1 | grep concepts.json`, then restore.
     Expected: one error, `assets/concepts.json … missing`. The page checks still run (the summary line is printed), and there is no stack trace.
  2. Run: `echo '{' > assets/concepts.json; npm run validate 2>&1 | grep concepts.json`, then restore.
     Expected: one `invalid JSON: …` error.
  3. Confirm `git diff --stat assets/concepts.json` is empty afterwards.

- [ ] **Step 8: Commit**

  ```bash
  git add assets/concepts.json scripts/validate.mjs tests/concepts.test.mjs
  git commit -m "concepts: assets/concepts.json (educator M1-M2) + validate section 1b"
  ```

---

### Task 3: Link d1b-18..21 in the map

**Files:**
- Modify: `assets/concepts.json`, in the concepts `dsa.lower-bound`, `dsa.search-on-answer` and `dsa.binary-search`.
- Read for wording: `src/dsa/foundations/d1b-binary-search.md`, exercises #18–#21 (around lines 314–600).

**Interfaces:**
- Consumes: the validate output from Task 2.

- [ ] **Step 1: Edit the JSON**, keeping the file's formatting style.
  - `dsa.lower-bound`:
    - append `"d1b-18", "d1b-19"` to the d1b `taught` entry's `checks`;
    - add the misconception `{ "id": "first-hit-is-first", "belief": …, "fix": …, "probes": ["d1b-18", "d1b-19"] }`. Belief: the first matching index the search hits is the first occurrence. Fix: on a match, keep searching left (`hi = mid`) until the range closes; only the boundary is the first occurrence.
  - `dsa.search-on-answer`: append `"d1b-20", "d1b-21"` to the d1b entry's `checks`.
  - `dsa.binary-search`:
    - add the misconception `{ "id": "shift-midpoint-safe", "belief": …, "fix": …, "probes": ["d1b-20", "d1b-21"] }`;
    - put it right after `float-midpoint`;
    - belief: `(lo + hi) >> 1` is a safe, faster midpoint;
    - fix: `>>` converts to a 32-bit integer, so once `lo + hi` reaches 2^31 the sum wraps; use `Math.floor((lo + hi) / 2)`.

  Match the wording of `belief` and `fix` to d1b's own text at #18–#21.

- [ ] **Step 2: Verify**
  - Run: `npm run validate 2>&1 | grep concepts.json`
    Expected: 0 errors and exactly 1 warning (sliding-window planned in d2b).
  - Run: `npx vitest run tests/concepts.test.mjs`
    Expected: PASS.

- [ ] **Step 3: Commit**

  ```bash
  git add assets/concepts.json
  git commit -m "concepts: link d1b-18..21 (find-the-bug) to lower-bound / search-on-answer, two misconceptions"
  ```

---

### Task 4: Text edits and final verification

**Files (modify, one paragraph or line each):**
- `.claude/skills/content-format/SKILL.md`: a new short section "Concept map", placed before "Checking your work". It covers:
  - the file `assets/concepts.json`, with a one-object example (take `dsa.lower-bound`, trimmed);
  - level = what that lesson's checks ask;
  - one concept = a one-line summary plus at least one check of its own;
  - block numbers are append-only;
  - validate enforces it.
- `.claude/skills/add-lesson/SKILL.md`: in the author step, add "update the lesson's concept entries in `assets/concepts.json` (validate fails on an unmapped lesson or an unclaimed id)".
- `.claude/agents/content-author.md`: one line saying it owns the lesson's concept entries, in the same edit as the blocks.
- `.claude/agents/content-reviewer.md`: add this checklist line to the Procedure: "the lesson's concept entries in assets/concepts.json match its goals; each written misconception has a probe, or say why not".
- `.claude/agents/tutor.md`, section "Find the material": read `assets/concepts.json`. It maps:
  - an exercise or card id → a concept, via `checks`;
  - a failed probe → a misconception, giving its `belief` and `fix`;
  - `prerequisites` → what to re-teach first.
- `.claude/skills/site-contract/SKILL.md`: one line in the gates section. Validate section 1b checks `assets/concepts.json` through `scripts/lib/concepts.mjs`, and block types come from `lessonFacts().outline`.
- `CLAUDE.md`: in the load-bearing files table, add one row for `assets/concepts.json` (the concept map: prerequisites, taught blocks and checks, misconceptions, checked by validate).

- [ ] **Step 1: Make the edits above.**

- [ ] **Step 2: Full verification**

  Run: `npm test`
  Expected: all pass. `tests/portal.test.mjs` is unchanged and passes.

  Run: `CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run check`
  Expected: clean. The only concept warning is sliding window.

- [ ] **Step 3: Seeded faults, run once by hand and not added to the suite**

  1. Copy `docs/agents/test-engineer/reports/5-artifacts/faults.mjs` to the scratchpad.
  2. Rewrite its three `../clone/...` imports to this worktree's absolute paths.
  3. Run `node <copy> assets/concepts.json`.

  Expected: each seeded fault gives exactly 1 error. Report the output in the final message.

- [ ] **Step 4: Commit**

  ```bash
  git add .claude CLAUDE.md
  git commit -m "concepts: document the map for authors, reviewer, tutor, site-contract"
  ```
