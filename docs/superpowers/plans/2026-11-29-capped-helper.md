summary: Plan for card #29: add capped() and capped.count() to the shared test prelude with vitest coverage, convert five pasted read/write Proxies in d1a/d1b/d2b, and document the helper in content-format.

# capped() Helper Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One `capped(base, { reads, writes })` helper in the test prelude that counts index reads/writes through a Proxy and throws past the budget, replacing the Proxies lessons paste.

**Architecture:** `capped` and a module-private `WeakMap` (proxy → counts) live in the `PRELUDE` string of `assets/runtime/harness.js`, so the browser sandbox and `run-snippets` both get it. Five existing lesson tests switch to it; `content-format` documents it.

**Tech Stack:** plain JS (prelude string), vitest (`tests/harness.test.mjs`), lesson Markdown, `npm run snippets` / `npm run check`.

**Spec:** `docs/superpowers/specs/2026-11-29-capped-helper-design.md`

## Global Constraints

- Read rule: a `get` whose key is a string matching `/^\d+$/` (includes indexes past the end). Write rule: a `set` with the same key rule. Nothing else counts (`length`, methods, symbols, negative, fractional).
- A kind (`reads` / `writes`) is counted only when its cap is given; at least one cap required; each cap a non-negative integer; `base` must be an array. Violations throw `TypeError`.
- The access that takes a count past its cap throws `Error("over the read budget (<cap>)")` / `Error("over the write budget (<cap>)")`. The count is incremented before the throw.
- `capped.count(a)` → `{ reads, writes }` (0 for an uncapped kind); throws `TypeError("capped.count: not a capped array")` for anything `capped` didn't make.
- `harness.js` must import cleanly in node (no browser globals). `PRELUDE` is a `String.raw` template: write `\d` as-is, no extra escaping.
- Don't touch d2b-04, d2b-11, or d1b-17's bad-index test. Don't touch the `stepper-kinds-for-trees-graphs-a` worktree.
- Smoke picks a random free port; no fixed ports to avoid.

## Review Focus

1. An author writes `capped(base)` or `{ read: 8000 }`: must throw, never run uncapped → Task 1 `rejects bad options`.
2. A learner's `try/catch` swallows the budget error: `capped.count(a).reads` must still show cap+1 so the after-assert fails → Task 1 `count survives a swallowed throw`.
3. Learner code calls `Array.isArray(a)` or reads `a.length`: must behave like an array and not count → Task 1 `looks like an array`.
4. In-place methods (`fill`, `sort`) on a write-capped array: their index writes count → Task 1 `methods write through set`.
5. Two capped arrays in one test (e.g. merge): counts stay separate → Task 1 `separate counts per array`.

---

### Task 1: `capped` in the prelude, with vitest

**Files:**
- Modify: `assets/runtime/harness.js` (PRELUDE, after `const assertEqual = assert.equal;`)
- Test: `tests/harness.test.mjs` (new `describe("capped", …)` using the existing `exec`)

**Interfaces:**
- Produces (global in every assembled program): `capped(base: any[], opts: { reads?: number, writes?: number }) → Proxy<any[]>`; `capped.count(a) → { reads: number, writes: number }`.

- [ ] **Step 1: Write the failing tests** in `tests/harness.test.mjs`, a new `describe("capped", …)`. Each runs code through `exec` and checks `r.logs` / `r.error` / `r.tests`:

```js
it("counts index reads, including past the end", async () => {
  const r = await exec(`const a = capped([1, 2, 3], { reads: 10 }); a[0]; a[2]; a[5]; a.length; a[-1]; a["1.5"]; a.map;
    console.log(JSON.stringify(capped.count(a)));`);
  expect(r.logs).toEqual(['{"reads":3,"writes":0}']);
});
it("throws on the read past the cap", async () => {
  const r = await exec(`const a = capped([1, 2, 3], { reads: 2 }); a[0]; a[1]; console.log("ok"); a[2]; console.log("no");`);
  expect(r.logs).toEqual(["ok"]);
  expect(r.error).toBe("Error: over the read budget (2)");
});
it("fails a test() with the budget message", async () => {
  const r = await exec(`test("t", () => { const a = capped([1, 2, 3], { reads: 1 }); a[0] + a[1]; }); await __runTests();`);
  expect(r.tests).toEqual([{ name: "t", ok: false, error: "over the read budget (1)" }]);
});
it("charges copies n reads", async () => {
  const r = await exec(`const a = capped(Array.from({ length: 50 }, (_, i) => i), { reads: 1000 });
    [...a]; a.slice(); Array.from(a); console.log(capped.count(a).reads);
    const b = capped(Array.from({ length: 50 }, (_, i) => i), { reads: 49 }); [...b];`);
  expect(r.logs).toEqual(["150"]);
  expect(r.error).toBe("Error: over the read budget (49)");
});
it("counts writes only with a write cap, and writes reach base", async () => {
  const r = await exec(`const b = [0, 0, 0]; const a = capped(b, { reads: 10 }); a[0] = 5;
    console.log(capped.count(a).writes, b[0]);
    const c = capped([0, 0, 0], { writes: 1 }); console.log(capped.count(c).reads); c[0] = 1; c[0]; c[1] = 2;`);
  expect(r.logs).toEqual(["0 5", "0"]);
  expect(r.error).toBe("Error: over the write budget (1)");
});
it("methods write through set", async () => {
  const r = await exec(`const a = capped([3, 1, 2], { writes: 100 }); a.fill(0); console.log(capped.count(a).writes);`);
  expect(r.logs).toEqual(["3"]);
});
it("count survives a swallowed throw", async () => {
  const r = await exec(`const a = capped([1, 2, 3], { reads: 2 }); try { a[0]; a[1]; a[2]; } catch {} console.log(capped.count(a).reads);`);
  expect(r.logs).toEqual(["3"]);
});
it("looks like an array", async () => {
  const r = await exec(`const a = capped([1, 2], { reads: 5 }); console.log(Array.isArray(a), a.length, capped.count(a).reads);`);
  expect(r.logs).toEqual(["true 2 0"]);
});
it("separate counts per array", async () => {
  const r = await exec(`const a = capped([1, 2], { reads: 5 }), b = capped([1, 2], { reads: 5 }); a[0]; a[1]; b[0];
    console.log(capped.count(a).reads, capped.count(b).reads);`);
  expect(r.logs).toEqual(["2 1"]);
});
it("rejects bad options and non-capped values", async () => {
  const r = await exec(`for (const f of [() => capped([1]), () => capped([1], { read: 8 }), () => capped([1], { reads: -1 }),
      () => capped([1], { reads: 1.5 }), () => capped([1], { reads: 2, writes: "3" }), () => capped("abc", { reads: 1 }), () => capped.count([1])])
    { try { f(); console.log("no throw"); } catch (e) { console.log(e.name); } }`);
  expect(r.logs).toEqual(Array(7).fill("TypeError"));
});
it("stops a quadratic scan fast at n = 5000", async () => {
  const r = await exec(`const n = 5000, a = capped(Array.from({ length: n }, (_, i) => i), { reads: 4 * n }); const t = Date.now();
    try { for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (a[i] + a[j] === -1) break; } catch (e) { console.log(e.message, Date.now() - t < 500); }`);
  expect(r.logs).toEqual(["over the read budget (20000) true"]);
});
```

- [ ] **Step 2: Run to see them fail.** `npx vitest run tests/harness.test.mjs` → the new tests FAIL (`capped is not defined`), the existing ones pass.

- [ ] **Step 3: Implement** `function capped(base, opts)` and `capped.count = (a) => …` in PRELUDE, backed by `const __cappedCounts = new WeakMap()` keyed on the returned Proxy. Proxy has a `get` trap (count, check cap, throw, then `Reflect.get`) and a `set` trap (same for writes, then `Reflect.set`). Add only the traps for the kinds that are capped, so an uncapped kind costs nothing. Validation and messages exactly as in Global Constraints.

- [ ] **Step 4: Run to see them pass.** `npx vitest run tests/harness.test.mjs` → all PASS. Then `npm test` → all PASS.

- [ ] **Step 5: Commit.** `git add assets/runtime/harness.js tests/harness.test.mjs && git commit -m "card #29: capped() read/write budget helper in the test prelude"`

### Task 2: Convert the pasted Proxies

**Files:**
- Modify: `src/dsa/foundations/d1a-big-o.md` (exercise #10 tests, ~line 236)
- Modify: `src/dsa/foundations/d1b-binary-search.md` (#17 "O(log n) reads" ~line 233, #10 ~line 284, #18 "3. fix: still O(log n)" ~line 363)
- Modify: `src/dsa/hashing-linear/d2b-two-pointers.md` (#10 "in place, linear writes" ~line 265)

**Interfaces:**
- Consumes: `capped`, `capped.count` from Task 1.

The same mechanical edit in each test: delete `let reads = 0;` (or `let writes = 0;`); replace the `new Proxy(base, …)` with `capped(base, { reads: C })` (d2b-10: `{ writes: 2000 }`) keeping the variable name (`nums` in d1a, `a` elsewhere); in the final assert replace `reads` / `writes` with `capped.count(<var>).reads` / `.writes`, keeping the message. `C` is the number in that test's existing final assert: d1a-10 8000, d1b-17 11, d1b-10 11, d1b-18 22, d2b-10 writes 2000. Leave the d1b-17 bad-index test, d2b-04 and d2b-11 as they are. Prose that says the test counts reads "through a Proxy" stays true; leave it.

Why acceptance can't change: same key rule, and "throws at C+1" fails exactly the runs where "`count <= C` after the call" failed; the after-assert stays for learner code that swallows the throw.

- [ ] **Step 1: Baseline.** `npm run snippets -- d1a && npm run snippets -- d1b && npm run snippets -- d2b` → all pass; note each converted exercise's "starter fails k/N" line.
- [ ] **Step 2: Edit the five tests** as above. `grep -n "new Proxy" src/` → only d1b-17's bad-index test, d2b-04 and d2b-11 remain.
- [ ] **Step 3: Rerun.** Same three snippet commands → all pass, and each converted exercise's "starter fails k/N" line matches Step 1.
- [ ] **Step 4: Spot-check one cap.** Paste d1a-10's starter (the `indexOf` version) into its `solution` fence, `npm run snippets -- d1a` → that exercise fails with `over the read budget (8000)`; restore the solution and rerun → clean. Do the same for d1b-10 with a linear scan (`for (let i = 0; i < a.length; i++) if (a[i] >= x) return i; return a.length;`) → `over the read budget (11)`; restore, rerun clean.
- [ ] **Step 5: Commit.** `git add src/ && git commit -m "card #29: d1a, d1b, d2b tests use capped()"`

### Task 3: Document `capped()` in content-format

**Files:**
- Modify: `.claude/skills/content-format/SKILL.md` (exercise section bullet list ~line 219; self-check bullet ~line 316)

**Interfaces:**
- Consumes: the Task 1 API and messages.

- [ ] **Step 1: Exercise section.** After the "Tests are appended after the learner's code…" bullet, add a bullet: `capped(base, { reads, writes })` returns the array wrapped so every whole-number index read (and write, if `writes` is given) counts, and the access past a cap throws "over the read budget (C)"; `capped.count(a)` gives `{ reads, writes }`. Spread, `slice`, `Array.from` and iteration read through it, so copying costs n reads. Always give a cap. Keep an after-assert on `capped.count` because learner code may catch the throw. One example, the d1a-10 test as converted in Task 2 (n = 2000, `reads: 8000`, the after-assert).
- [ ] **Step 2: Self-check bullet.** "Count element reads through a `Proxy` over the input instead." → "Cap element reads with `capped()` instead." In the "Copying must be counted" sub-bullet, say `capped()` already charges copies as n reads, and the d2b-04 method charge (`reads += 100000` on function/symbol keys) is only for tests that forbid copying ("in place"), which still use their own Proxy.
- [ ] **Step 3: Verify.** `grep -n "capped" .claude/skills/content-format/SKILL.md` shows both places; `npm run validate` passes.
- [ ] **Step 4: Commit.** `git add .claude/skills/content-format/SKILL.md && git commit -m "card #29: content-format documents capped()"`

### Task 4: Full gate

- [ ] **Step 1:** `CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run check` (plain `npm run check` if Google Chrome is installed) → clean. `npm test` → all pass.
- [ ] **Step 2:** If anything fails, fix in the owning task's files and commit with a `card #29:` message. If a Task 2 conversion turns out to change acceptance, revert only that test and note which one in the commit message.
