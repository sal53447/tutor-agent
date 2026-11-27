summary: Two tasks: a tested concurrency limiter in scripts/lib/pool.mjs, then run-snippets.mjs taking lesson ids and running blocks through the limiter in document order, with the add-lesson and CLAUDE.md docs updated.

# Snippets per Lesson Id, Pool of 4: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `npm run snippets -- <id>` checks one lesson, and up to 4 snippet child processes run at once, with the report in today's order.

**Architecture:** A tiny promise limiter (`scripts/lib/pool.mjs`) caps how many `run()` calls are inside `spawn` at once. `run-snippets.mjs` turns each block into an async task that returns its report rows, starts every task with `Promise.all`, and flattens the results in document order before printing. Arguments are resolved against manifest ids first, then treated as file paths.

**Tech Stack:** Node ≥ 20 ESM, vitest 2.1.8, no new dependencies.

**Spec:** `docs/superpowers/specs/2026-11-27-snippets-per-lesson-id-pool-design.md`

## Global Constraints

- Pool size: 4, a constant in the script, no flag or environment variable.
- Unknown argument (not a manifest id, not an existing file): exit non-zero with `unknown lesson id or file: <arg>` on stderr.
- No arguments still means every lesson in the manifest. The path form `content/…html` keeps working.
- `--json` output shape (`{ ok, results: [{ file, block, line, kind, status, detail }] }`) and the exit code rule (1 if any fail) don't change.
- Keep one child process per snippet, the 5 s `SIGKILL` timeout and `settleMs: 80`.
- `package.json` scripts and `npm run check` don't change.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Don't touch the files of the parallel build `math-blocks-formulas-katex-and-i`. Only the files listed below change.

## Review Focus

1. **A rejected task wipes the whole report.** If `writeFile` or a parse step inside one block's task throws, `Promise.all` rejects and nothing prints. Expect a `fail` row for that block, with the other rows intact. Covered by the `.catch` → fail row in Task 2 Step 4, plus Task 1's `rejection frees the slot`. A block can't be made to throw from a real lesson, so there is no script-level test.
2. **Duplicate or mixed arguments** (`d1b d1b`, or `d1b content/dsa/foundations/d1b-binary-search.html`): expect each lesson to be checked once. Test: Task 2, `duplicate selectors check the lesson once`.
3. **Order across lessons:** a full run must list d1a rows before d1b rows, with lines ascending inside each file. Test: Task 2, `full run keeps document order`.
4. **Timeouts under load:** 4 concurrent children must not push a normal snippet past 5 s. Check that the full run gives the same pass/fail counts as `main` (Task 2, Step 7).
5. **Limiter slot leak:** a task that rejects must still free its slot, or the run hangs once 4 have failed. Test: Task 1, `rejection frees the slot`.

---

### Task 1: Concurrency limiter

**Files:**
- Create: `scripts/lib/pool.mjs`
- Test: `tests/pool.test.mjs`

**Interfaces:**
- Produces: `export function limiter(max: number): <T>(fn: () => Promise<T>) => Promise<T>`. It starts `fn` when fewer than `max` calls are in flight, otherwise queues it (FIFO). The returned promise settles exactly as `fn`'s does, and the slot is freed in both cases.

- [ ] **Step 1: Write the failing tests** in `tests/pool.test.mjs`:
  - `caps concurrency at max`: `const lim = limiter(4)`. Run 10 tasks, each incrementing `active`, recording `peak = Math.max(peak, active)`, awaiting `setTimeout` 10 ms, then decrementing. `await Promise.all(...)`. Assert `peak === 4`.
  - `returns each task's result in call order`: `await Promise.all([1,2,3,4,5,6].map(n => lim(async () => n * 2)))` deep-equals `[2,4,6,8,10,12]`.
  - `rejection frees the slot`: `const lim = limiter(1)`. `await expect(lim(() => Promise.reject(new Error("x")))).rejects.toThrow("x")`, then `await expect(lim(async () => "ok")).resolves.toBe("ok")`.
- [ ] **Step 2: Run** `npx vitest run tests/pool.test.mjs`. Expected: FAIL (cannot resolve `../scripts/lib/pool.mjs`).
- [ ] **Step 3: Implement `limiter(max)`** in `scripts/lib/pool.mjs`, using an `active` counter plus an array of waiting resolvers, with release in `finally`.
- [ ] **Step 4: Run** `npx vitest run tests/pool.test.mjs`. Expected: 3 passed.
- [ ] **Step 5: Commit**
```bash
git add scripts/lib/pool.mjs tests/pool.test.mjs
git commit -m "snippets: promise limiter for the child-process pool"
```

### Task 2: Lesson ids and the pool in run-snippets.mjs, plus docs

**Files:**
- Modify: `scripts/run-snippets.mjs` (argument resolution around lines 26–30, `run()` at 44–71, the main loop at 76–139, usage header at 10–13)
- Modify: `.claude/skills/add-lesson/SKILL.md:36-39`
- Modify: `CLAUDE.md` Running block (the `npm run snippets` line)
- Test: `tests/snippets.test.mjs`

**Interfaces:**
- Consumes: `limiter(max)` from `scripts/lib/pool.mjs` (Task 1).
- Produces: CLI only. `node scripts/run-snippets.mjs [--json] [<id>|<path>]...`.

- [ ] **Step 1: Write the failing tests** in `tests/snippets.test.mjs`. `beforeAll` runs `node scripts/build.mjs` (timeout 60 s). A helper `snip(...args)` runs `node scripts/run-snippets.mjs --json ...args` with `spawnSync` and returns `{ status, json, stderr }`; `json` is parsed from stdout only when the status allows it. Give each test a 60 s timeout.
  - `id selects one lesson`: `snip("d1b")`. Status 0, `json.results.length > 0`, and every `r.file === "content/dsa/foundations/d1b-binary-search.html"`.
  - `id and path give the same results`: `snip("d1b").json.results` deep-equals `snip("content/dsa/foundations/d1b-binary-search.html").json.results`.
  - `unknown id fails clearly`: `snip("zz9")`. Status ≠ 0 and `stderr` contains `unknown lesson id or file: zz9`.
  - `duplicate selectors check the lesson once`: `snip("d1b", "d1b").json.results` deep-equals `snip("d1b").json.results`.
  - `full run keeps document order`: `snip()`. The files appear in manifest order (`d1a` rows all before `d1b` rows), and within each file `line` never decreases.
- [ ] **Step 2: Run** `npx vitest run tests/snippets.test.mjs`. Expected: `id selects one lesson`, `unknown id`, `duplicate selectors` and `id and path` fail (an id is read as a missing path, so `readFile` throws ENOENT). `full run keeps document order` passes already; it guards the refactor.
- [ ] **Step 3: Argument resolution.** Build `byId = new Map(allLessons().map(l => [l.id, path.join(root, l.path.slice(1))]))`. For each non-`--` argument: if it's in `byId`, use that file. Else, if `existsSync(path.resolve(arg))`, use that path. Else write `unknown lesson id or file: <arg>` to stderr and `process.exit(2)`. Remove duplicates with a `Set`, keeping first-seen order. No arguments means every lesson, as today.
- [ ] **Step 4: Pool.** Add `const POOL = 4` and `const slot = limiter(POOL)`, and wrap the body of `run()` from `writeFile` through the child's `close` in `slot(...)`. Restructure the loop so each block pushes `async () => rows[]` into a task list. Inside a task, `push` appends to that task's local array, and the fix/complete solution → starter order stays sequential inside one task. A per-lesson parse error such as `no <article>` becomes a task returning that one row. Then `const report = (await Promise.all(tasks.map(t => t().catch(e => [{ file, block, line, kind: "-", status: "fail", detail: String(e.message || e) }])))).flat()`. Capture `file`/`block`/`line`/`kind` in the closure so the catch row has them. Printing and exit stay as today.
- [ ] **Step 5: Run** `npx vitest run tests/snippets.test.mjs tests/pool.test.mjs`. Expected: all pass. Then run `npm test`; expected: the whole suite passes.
- [ ] **Step 6: Docs.**
  - Usage header in `run-snippets.mjs`: add `npm run snippets -- d1b [more ids or files…]`.
  - `CLAUDE.md` Running block: change the snippets line to `npm run snippets -- d1b      # runs playgrounds/exercises in node (lesson id or html path)`.
  - `add-lesson/SKILL.md`: replace the code block and line 39 with
    ```bash
    npm run build && npm run validate && npm run snippets -- <id> && npm run smoke -- <id>
    ```
    plus one sentence: "`npm run check -- <id>` scopes only smoke; snippets in it still runs every lesson, so use the line above for one lesson and the full `npm run check` before a merge." Leave the next sentence ("Send failures back…") as it is.
- [ ] **Step 7: Compare with main and time it.** Without stashing, run `git show main:scripts/run-snippets.mjs > "$SCRATCH/old-snippets.mjs"`, then copy it next to the new one as `scripts/.old-run-snippets.mjs` for the run (it resolves `root` from its own directory) and delete it afterwards. Run each of these with `/usr/bin/time -f %e`:
  - old full run and new full run;
  - old `content/dsa/foundations/d1b-binary-search.html` and new `d1b`.

  Expected: the `✓/✗/–` lines are identical between old and new, the same counts, and the new times are lower. Note the four times for the commit message.
- [ ] **Step 8: Commit**
```bash
git add scripts/run-snippets.mjs tests/snippets.test.mjs .claude/skills/add-lesson/SKILL.md CLAUDE.md
git commit -m "snippets: lesson ids and a pool of 4 (card #21)

full: <old>s → <new>s · d1b: <old>s → <new>s"
```
