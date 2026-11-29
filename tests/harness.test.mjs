import { describe, expect, it } from "vitest";
import { assemble } from "../assets/runtime/harness.js";

// Runs assembled code in this process by importing it as a data: URL module; __post collects.
async function exec(code, mode = "worker") {
  const msgs = [];
  globalThis.__collect = (m) => msgs.push(m);
  const src = assemble(code, { mode, settleMs: 20, postFn: "(m) => globalThis.__collect(m)" });
  await import("data:text/javascript;base64," + Buffer.from(src).toString("base64"));
  for (let i = 0; i < 100 && !msgs.some(m => m.type === "done"); i++) await new Promise(r => setTimeout(r, 25));
  return { msgs, logs: msgs.filter(m => m.type === "log").map(m => m.text), error: msgs.find(m => m.type === "error")?.text, tests: msgs.find(m => m.type === "tests")?.results };
}

describe("harness.assemble", () => {
  it("captures console output in event-loop order", async () => {
    const r = await exec(`console.log("1"); setTimeout(() => console.log("2"), 0); Promise.resolve().then(() => console.log("3")); console.log("4");`);
    expect(r.logs).toEqual(["1", "4", "3", "2"]);
    expect(r.msgs.at(-1).type).toBe("done");
  });

  it("formats values like a console", async () => {
    const r = await exec(`console.log([1, "a", { b: null }], new Map([["k", 1]]), undefined, () => {}, 10n);`);
    expect(r.logs[0]).toBe("[ 1, 'a', { b: null } ] Map(1) { 'k' => 1 } undefined [Function] 10n");
  });

  it("reports thrown errors and still finishes", async () => {
    const r = await exec(`console.log("before"); null.x;`);
    expect(r.logs).toEqual(["before"]);
    expect(r.error).toMatch(/^TypeError/);
    expect(r.msgs.at(-1).type).toBe("done");
  });

  it("supports top-level await", async () => {
    const r = await exec(`const v = await Promise.resolve(42); console.log(v);`);
    expect(r.logs).toEqual(["42"]);
  });

  it("runs test() blocks and reports per-test results", async () => {
    const r = await exec(`
      const add = (a, b) => a + b;
      test("adds", () => assert.equal(add(1, 2), 3));
      test("deep", () => assert.equal({ a: [1] }, { a: [1] }));
      test("fails", () => assert.equal(add(1, 2), 4));
      test("throws", () => assert.throws(() => { throw new Error("x"); }));
      test("rejects", async () => assert.rejects(Promise.reject(new Error("y"))));
      await __runTests();`);
    expect(r.tests.map(t => t.ok)).toEqual([true, true, false, true, true]);
    expect(r.tests[2].error).toBe("expected 4, got 3");
  });

  it("hoists imports and drops `import express` in express mode", () => {
    const src = assemble(`import express from "express";\nimport { x } from "y";\nconsole.log(1);`, { mode: "express", postFn: "() => {}" });
    expect(src.trimStart().startsWith('import { x } from "y";')).toBe(true);
    expect(src).not.toContain('from "express"');
    expect(src).toContain("globalThis.express = express");
  });
});

describe("sim-express", () => {
  it("runs middleware, params, error handlers and 404s", async () => {
    const r = await exec(`
      const app = express();
      app.use((req, res, next) => { req.user = "u1"; next(); });
      app.get("/items/:id", (req, res) => res.json({ id: req.params.id, user: req.user, q: req.query.v }));
      app.post("/boom", () => { throw new Error("kaboom"); });
      app.use((err, req, res, next) => res.status(500).json({ error: err.message }));
      const a = await request(app, { path: "/items/7?v=1" });
      const b = await request(app, { method: "POST", path: "/boom" });
      const c = await request(app, { path: "/nope" });
      console.log(a.status, JSON.stringify(a.body));
      console.log(b.status, JSON.stringify(b.body));
      console.log(c.status, JSON.stringify(c.body));`, "express");
    expect(r.error).toBeUndefined();
    expect(r.logs).toEqual([
      '200 {"id":"7","user":"u1","q":"1"}',
      '500 {"error":"kaboom"}',
      '404 {"error":"Cannot GET /nope"}',
    ]);
  });

  it("mounts routers under a prefix and parses JSON bodies", async () => {
    const r = await exec(`
      const app = express();
      app.use(express.json());
      const users = express.Router();
      users.get("/", (req, res) => res.json(["a"]));
      users.post("/", (req, res) => res.status(201).json(req.body));
      app.use("/users", users);
      console.log((await request(app, { path: "/users" })).body);
      const p = await request(app, { method: "POST", path: "/users", body: '{"name":"n"}' });
      console.log(p.status, p.body.name);`, "express");
    expect(r.error).toBeUndefined();
    expect(r.logs).toEqual(["[ 'a' ]", "201 n"]);
  });

  it("reports a handler that never responds", async () => {
    const r = await exec(`
      const app = express();
      app.get("/hang", (req, res) => { /* forgot res.send */ });
      try { await request(app, { path: "/hang" }); } catch (e) { console.log(e.message); }`, "express");
    expect(r.logs[0]).toMatch(/never responded/);
  });
});

describe("capped", () => {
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
});
