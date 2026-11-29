import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { allLessons } from "../assets/manifest.js";
import { formatReport, resolveLesson, summarize } from "../scripts/lib/lesson-gates.mjs";

const L = allLessons();
const r = (code, stdout, ms = 100) => ({ code, stdout, stderr: "", ms });

describe("resolveLesson", () => {
  it("maps a manifest id to its repo-relative html path", () => {
    expect(resolveLesson(["d1b"], L)).toEqual({ ok: true, id: "d1b", html: "content/dsa/foundations/d1b-binary-search.html" });
  });

  it("rejects a missing id or more than one id with usage", () => {
    expect(resolveLesson([], L).message).toMatch(/^usage:/);
    expect(resolveLesson(["d1b", "d2b"], L).ok).toBe(false);
    expect(resolveLesson(["d1b", "d2b"], L).message).toMatch(/^usage:/);
  });

  it("rejects an unknown id and lists the known ones; ids are exact", () => {
    expect(resolveLesson(["zz9"], L).message).toBe("unknown lesson id: zz9 (known: d1a, d1b, d1c, d2b)");
    expect(resolveLesson(["D1B"], L).ok).toBe(false);
  });

  it("ignores -- flags", () => {
    expect(resolveLesson(["--json", "d1b"], L).ok).toBe(true);
  });
});

describe("summarize", () => {
  it("counts validate errors and warnings", () => {
    const s = summarize("validate", r(0, JSON.stringify({ ok: true, errors: [], warnings: [{}] }), 200));
    expect(s).toMatchObject({ gate: "validate", ok: true, detail: "0 errors, 1 warnings", ms: 200 });
  });

  it("counts snippets pass/total and skipped", () => {
    const out = JSON.stringify({ ok: true, results: [{ status: "pass" }, { status: "pass" }, { status: "skip" }] });
    expect(summarize("snippets", r(0, out)).detail).toBe("2/2, 1 skipped");
  });

  it("lets the exit code decide ok, not the JSON", () => {
    expect(summarize("snippets", r(1, JSON.stringify({ ok: true, results: [] }))).ok).toBe(false);
  });

  it("survives unparseable JSON", () => {
    expect(summarize("validate", r(1, "TypeError: boom\n  at x"))).toMatchObject({ ok: false, detail: "exit 1" });
  });

  it("reads smoke's text output", () => {
    expect(summarize("smoke", r(0, "d1b ok — stepper\n\nsmoke: all good\n")).detail).toBe("ok");
    expect(summarize("smoke", r(1, "  ✗ d1b: x\n\n1 failures\n")).detail).toBe("1 failures");
  });

  it("gives build no detail", () => {
    expect(summarize("build", r(0, "built 3 lessons\n")).detail).toBe("");
  });
});

describe("formatReport", () => {
  it("prints one line per gate and a failed gate's output", () => {
    const results = [
      { gate: "build", ok: true, detail: "", ms: 100 },
      { gate: "smoke", ok: false, detail: "1 failures", ms: 6300 },
    ];
    expect(formatReport(results, new Map([["smoke", "boom"]])))
      .toBe("build    ✓  0.1s\nsmoke    ✗  1 failures  6.3s\n--- smoke output ---\nboom");
  });
});

describe("lesson CLI", () => {
  const root = path.resolve(import.meta.dirname, "..");
  const run = (...args) => spawnSync(process.execPath, ["scripts/lesson.mjs", ...args], { cwd: root, encoding: "utf8" });

  it("exits 2 on an unknown id without running a gate", () => {
    const p = run("zz9");
    expect(p.status).toBe(2);
    expect(p.stderr).toContain("unknown lesson id: zz9");
    expect(p.stdout).not.toMatch(/^build/m);
  });

  it("exits 2 with usage when no id is given", () => {
    const p = run();
    expect(p.status).toBe(2);
    expect(p.stderr).toMatch(/^usage:/);
  });

  it("exits 2 on two ids", () => {
    expect(run("d1b", "d2b").status).toBe(2);
  });

  it("exits 2 on a file path instead of an id", () => {
    expect(run("content/dsa/foundations/d1b-binary-search.html").status).toBe(2);
  });
});
