summary: Plan for card #20 in three tasks: pure gate-summary helpers with tests, the `npm run lesson -- <id>` CLI, and the prompt and doc edits (content-author's INDEX line, add-lesson steps 3 and 5, CLAUDE.md, site-contract).

# Leaner Lesson Orchestration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One command, `npm run lesson -- <id>`, runs the four gates for one lesson and prints one line per gate, and the content-author hands back its INDEX.md line, so the add-lesson orchestrator needs fewer turns.

**Architecture:** `scripts/lesson.mjs` spawns the existing gate scripts unchanged (`build.mjs`, `validate.mjs <html>`, `run-snippets.mjs <id>`, `smoke.mjs <id>`) and captures their output. Pure helpers in `scripts/lib/lesson-gates.mjs` turn each result into a summary line and format the report, so they can be tested without Chrome. The rest is prompt and doc edits.

**Tech Stack:** Node ≥ 20 ESM, `node:child_process` `spawnSync`, vitest 2.

**Spec:** `docs/superpowers/specs/2026-11-28-leaner-lesson-orchestration-design.md`

## Global Constraints

- No change to `build.mjs`, `validate.mjs`, `run-snippets.mjs` or `smoke.mjs` (gates stay as they are).
- No hard-coded Chrome path. Child processes get `process.env` as is, so `CHROME` passes through. On dev, verify with `CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`.
- Exit codes: 0 when all gates pass, 1 when any gate fails, 2 for usage errors (unknown, missing or extra id).
- On success, print only the four summary lines. A failed gate's captured stdout and stderr go after the summary, under `--- <gate> output ---`.
- If build fails, stop and run no further gates. Otherwise run all four, even after a failure.
- Don't build an MCP-free wrapper, alias or profile.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Don't touch other builds' files or ports (worktrees `find-the-bug-exercises-ai-era-as`, `lesson-page-goals-block-outline`).

## Review Focus

1. **Gate JSON doesn't parse** (a crash prints a stack trace to stdout). The summary must still show `✗` with the exit code, and the raw output must be printed. It must not throw. Test: `summarize` with garbage stdout and code 1 (Task 1).
2. **Gate passes with exit 0 but its JSON shows failures, or the reverse.** The exit code decides ✓/✗, and the JSON only supplies the counts. Test: `summarize("snippets", code 1, json ok:true)` gives `ok:false` (Task 1).
3. **Id with different casing or a path, e.g. `D1B` or `content/…html`.** Only exact manifest ids are accepted. Anything else is an unknown id: exit 2 and the list of known ids. Test in Task 2.
4. **Smoke can't find Chrome** (no `CHROME` set on dev). Smoke exits non-zero with a launch error, so the line reads `smoke ✗` and Chrome's error text is printed after the summary. Covered by the failure-output rule. Check it by hand in Task 2, Step 6.
5. **Extra arguments** (`npm run lesson -- d1b d2b`). This is a usage error, exit 2: one id only. Test in Task 2.

---

### Task 1: Gate summary helpers

**Files:**
- Create: `scripts/lib/lesson-gates.mjs`
- Test: `tests/lesson.test.mjs`

**Interfaces:**
- Produces:
  - `resolveLesson(args: string[], lessons: {id, path}[]) -> {ok: true, id, html} | {ok: false, message}`. `html` is the repo-relative path (`l.path` without its leading `/`). Message formats: no id gives `usage: npm run lesson -- <id>`. More than one id gives the same usage message. An unknown id gives `unknown lesson id: <x> (known: d1a, d1b, d2b)`, with the known ids taken from `lessons` in manifest order. Arguments that start with `--` are ignored.
  - `summarize(gate: "build"|"validate"|"snippets"|"smoke", r: {code: number, stdout: string, stderr: string, ms: number}) -> {gate, ok: boolean, detail: string, ms}`. `ok` is `r.code === 0`. The detail depends on the gate:
    - validate parses `--json` stdout `{errors[], warnings[]}` and gives `"<e> errors, <w> warnings"`;
    - snippets parses `--json` stdout `{results[{status}]}` and gives `"<pass>/<total>"`, adding `", <s> skipped"` when s > 0 (`total` counts pass and fail, not skip);
    - smoke counts lines matching `/^\S+ ok\b/m` for pass and takes the `/(\d+) failures/` count, giving `"ok"` or `"<n> failures"`;
    - build gives `""`.
    - If JSON parsing fails, detail is `"exit <code>"`.
  - `formatReport(results: Summary[], outputs: Map<gate, string>) -> string`. Each line is `gate.padEnd(9) + (ok ? "✓" : "✗") + "  " + detail + "  " + (ms/1000).toFixed(1) + "s"`, with a double space before the time and the detail omitted when empty. Then, for each failed gate in order, `\n--- <gate> output ---\n<output>`.

- [ ] **Step 1: Write the failing tests** in `tests/lesson.test.mjs` (import from `../scripts/lib/lesson-gates.mjs`):
  - `resolveLesson(["d1b"], L)` gives `{ok:true, id:"d1b", html:"content/dsa/foundations/d1b-binary-search.html"}`, with `L = allLessons()`.
  - `resolveLesson([], L).message` matches `/^usage:/`. `resolveLesson(["d1b","d2b"], L).ok` is `false`.
  - `resolveLesson(["zz9"], L).message === "unknown lesson id: zz9 (known: d1a, d1b, d2b)"`. Also `resolveLesson(["D1B"], L).ok === false`.
  - `summarize("validate", {code:0, stdout: JSON.stringify({ok:true, errors:[], warnings:[{}]}), stderr:"", ms:200})` gives `{ok:true, detail:"0 errors, 1 warnings"}`.
  - `summarize("snippets", {code:0, stdout: JSON.stringify({ok:true, results:[{status:"pass"},{status:"pass"},{status:"skip"}]}), …})` gives the detail `"2/2, 1 skipped"`.
  - `summarize("snippets", {code:1, stdout: JSON.stringify({ok:true, results:[]}), …}).ok === false` (Review Focus 2).
  - `summarize("validate", {code:1, stdout:"TypeError: boom\n  at …", …})` gives `{ok:false, detail:"exit 1"}` without throwing (Review Focus 1).
  - `summarize("smoke", {code:0, stdout:"d1b ok — stepper\n\nsmoke: all good\n", …}).detail === "ok"`. With `code:1` and `"  ✗ d1b: x\n\n1 failures\n"` the detail is `"1 failures"`.
  - `formatReport` on build ✓ (ms 100) and smoke ✗ (ms 6300, output `"boom"`) gives exactly `"build    ✓  0.1s\nsmoke    ✗  1 failures  6.3s\n--- smoke output ---\nboom"`.

- [ ] **Step 2: Run** `npx vitest run tests/lesson.test.mjs`. Expected: FAIL, the module is not found.

- [ ] **Step 3: Implement the three functions** in `scripts/lib/lesson-gates.mjs` as specified under Interfaces. They are pure: no fs and no process access.

- [ ] **Step 4: Run** `npx vitest run tests/lesson.test.mjs`. Expected: all pass.

- [ ] **Step 5: Commit**
```bash
git add scripts/lib/lesson-gates.mjs tests/lesson.test.mjs
git commit -m "card #20: lesson gate summary helpers"
```

### Task 2: `npm run lesson -- <id>` CLI

**Files:**
- Create: `scripts/lesson.mjs`
- Modify: `package.json` (scripts: add `"lesson": "node scripts/lesson.mjs"`)
- Test: `tests/lesson.test.mjs` (add a `describe("lesson CLI")`)

**Interfaces:**
- Consumes: `resolveLesson`, `summarize` and `formatReport` from Task 1. Also `allLessons()` from `assets/manifest.js`.
- Produces: the command `node scripts/lesson.mjs <id>`. Its stdout is the report and its exit code is 0, 1 or 2.

- [ ] **Step 1: Write the failing CLI tests.** They use `spawnSync(process.execPath, ["scripts/lesson.mjs", ...args], {cwd: root, encoding: "utf8"})` and only cover the usage paths, so no Chrome is needed:
  - `["zz9"]` gives status 2 and stderr containing `unknown lesson id: zz9`. Stdout contains no `build` line, because no gate ran.
  - `[]` gives status 2 and stderr matching `/^usage:/`.
  - `["d1b", "d2b"]` gives status 2 (Review Focus 5).
  - `["content/dsa/foundations/d1b-binary-search.html"]` gives status 2 (Review Focus 3).

- [ ] **Step 2: Run** `npx vitest run tests/lesson.test.mjs`. Expected: the new tests FAIL.

- [ ] **Step 3: Implement `scripts/lesson.mjs`.**
  - Start with a header comment giving usage and the `CHROME=<path>` note, in the style of `run-snippets.mjs`.
  - Call `resolveLesson(process.argv.slice(2), allLessons())`. If it isn't ok, write the message to stderr and exit 2.
  - Otherwise run the gates in order with `spawnSync(process.execPath, [script, ...args], {cwd: root, encoding: "utf8", env: process.env, maxBuffer: 64 MB})`, timing each with `performance.now()`:
    - `build.mjs`;
    - `validate.mjs --json <html>`;
    - `run-snippets.mjs --json <id>`;
    - `smoke.mjs <id>`.
  - After build `✗`, stop.
  - Collect `summarize` results. For failed gates, `outputs.set(gate, stdout + stderr)`.
  - Print `formatReport` and exit 1 if any gate failed, else 0.

- [ ] **Step 4: Run** `npx vitest run tests/lesson.test.mjs`. Expected: all pass.

- [ ] **Step 5: Add the npm script and run both lessons for real.**
  - Run `CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run lesson -- d1b`, then the same with `d2b`.
  - Expected: four `✓` lines each and exit 0 (`echo $?`).
  - Snippet counts should match `npm run snippets -- d1b`.

- [ ] **Step 6: Check the failure path by hand.**
  - Run `CHROME=/nonexistent npm run lesson -- d1b`.
  - Expected: `smoke ✗`, then a `--- smoke output ---` section with the launch error, and exit 1 (Review Focus 4).
  - The other three lines are still `✓`.

- [ ] **Step 7: Commit**
```bash
git add scripts/lesson.mjs package.json tests/lesson.test.mjs
git commit -m "card #20: npm run lesson -- <id> runs all four gates for one lesson"
```

### Task 3: Prompts and docs

**Files:**
- Modify: `.claude/agents/content-author.md` (section "Report (≤ 12 lines)")
- Modify: `.claude/skills/add-lesson/SKILL.md` (steps 2, 3, 5)
- Modify: `CLAUDE.md` ("Running" block)
- Modify: `.claude/skills/site-contract/SKILL.md` ("Gates" block)

**Interfaces:**
- Consumes: the command from Task 2 and the INDEX line shape from `.claude/skills/curriculum-indexer/SKILL.md` § "Output format" / "Summary rules".

- [ ] **Step 1: `content-author.md`.**
  - Rename the section to "Report (≤ 13 lines)".
  - Append: the last line of the report is the lesson's finished INDEX.md entry, `- **<id> — <title>** — <1–2 sentences>`, written by the summary rules in `.claude/skills/curriculum-indexer/SKILL.md` § "Summary rules", which the author reads directly. On a revision, return the updated line.
  - Leave the author's own proof commands ("Work order" step 4) unchanged. The design doesn't touch them, and smoke needs a `CHROME` that an author's shell may not have.

- [ ] **Step 2: `add-lesson/SKILL.md`.**
  - **Step 2:** the author's report ends with its INDEX.md line.
  - **Step 3:**
    - Replace the code block with `npm run lesson -- <id>`: all four gates for that lesson, one line each, and a failed gate's output below.
    - Delete the sentence saying that `check -- <id>` scopes only smoke and that snippets runs every lesson.
    - Keep "the full `npm run check` before a merge".
    - Add "`CHROME=<path>` where Google Chrome isn't installed".
  - **Step 5:**
    - Paste the author's line under its section in INDEX.md and update the topic's lesson count and `about N min` total.
    - Adjust the line if the review loop changed what the lesson teaches.
    - Run the `curriculum-indexer` skill only when the line is missing or the lesson opens a new section or topic.
    - Keep the report list.

- [ ] **Step 3: `CLAUDE.md` "Running".**
  - After the `smoke` line, add `npm run lesson -- d1b  # build + validate + snippets + smoke for one lesson, one line per gate`.
  - Below the code block, add one line: "Starting Claude without MCP servers (`--strict-mcp-config`) saves only about 1.7k of a 38.7k starting context (measured 2026-11-28, card #20), so it isn't worth it."

- [ ] **Step 4: `site-contract/SKILL.md` "Gates".** Add `npm run lesson -- <id>       # build + validate + snippets + smoke for one lesson, one summary line each` above the `check` line.

- [ ] **Step 5: Full verification.**
  - Run `npm test`. Expected: all pass, including `tests/lesson.test.mjs`.
  - Run `CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run check`. Expected: exit 0.

- [ ] **Step 6: Commit**
```bash
git add .claude/agents/content-author.md .claude/skills/add-lesson/SKILL.md CLAUDE.md .claude/skills/site-contract/SKILL.md
git commit -m "card #20: add-lesson uses npm run lesson; author returns its INDEX.md line"
```
