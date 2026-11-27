import { beforeAll, describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { allLessons } from "../assets/manifest.js";

const root = path.resolve(import.meta.dirname, "..");
const D1B = "content/dsa/foundations/d1b-binary-search.html";

function snip(...args) {
  const r = spawnSync(process.execPath, ["scripts/run-snippets.mjs", "--json", ...args], { cwd: root, encoding: "utf8" });
  let json = null;
  if (r.status === 0 || r.status === 1) { try { json = JSON.parse(r.stdout); } catch { json = null; } }
  return { status: r.status, json, stderr: r.stderr };
}

beforeAll(() => {
  const r = spawnSync(process.execPath, ["scripts/build.mjs"], { cwd: root, encoding: "utf8" });
  if (r.status !== 0) throw new Error("build failed: " + r.stderr);
}, 60_000);

describe("run-snippets", () => {
  it("id selects one lesson", () => {
    const { status, json } = snip("d1b");
    expect(status).toBe(0);
    expect(json.results.length).toBeGreaterThan(0);
    for (const r of json.results) expect(r.file).toBe(D1B);
  }, 60_000);

  it("id and path give the same results", () => {
    expect(snip("d1b").json.results).toEqual(snip(D1B).json.results);
  }, 60_000);

  it("unknown id fails clearly", () => {
    const { status, stderr } = snip("zz9");
    expect(status).not.toBe(0);
    expect(stderr).toContain("unknown lesson id or file: zz9");
  }, 60_000);

  it("duplicate selectors check the lesson once", () => {
    const once = snip("d1b").json.results;
    expect(snip("d1b", "d1b").json.results).toEqual(once);
    expect(snip("d1b", D1B).json.results).toEqual(once);
  }, 60_000);

  it("full run keeps document order", () => {
    const order = allLessons().map(l => l.path.slice(1));
    const { json } = snip();
    let prev = { idx: -1, line: -Infinity };
    for (const r of json.results) {
      const idx = order.indexOf(r.file);
      expect(idx).toBeGreaterThanOrEqual(prev.idx);
      if (idx === prev.idx) expect(r.line ?? 0).toBeGreaterThanOrEqual(prev.line);
      prev = { idx, line: r.line ?? 0 };
    }
  }, 60_000);
});
