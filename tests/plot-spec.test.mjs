import { describe, expect, it } from "vitest";
import { PLOT_KEYS, plotSpecErrors, compilePlot, plotEvalErrors, formatReadout } from "../assets/runtime/plot-spec.js";
import { renderLesson } from "../scripts/build.mjs";

const REG = {
  x: [0, 7], y: [0, 9],
  points: [[1, 1.8], [2, 3.1], [3, 3.9], [4, 5.2], [5, 5.8], [6, 7.1]],
  params: { m: { min: -1, max: 3, step: 0.05, value: 0.5 }, b: { min: -2, max: 4, step: 0.1, value: 0 } },
  fns: [{ fn: "m * x + b" }],
  residuals: true,
  readouts: [{ label: "MSE", expr: "points.reduce((s, [x, y]) => s + (y - (m * x + b)) ** 2, 0) / points.length" }],
};
const has = (errs, s) => errs.some((e) => e.includes(s));

describe("plotSpecErrors", () => {
  it("accepts the regression spec", () => {
    expect(PLOT_KEYS).toEqual(["x", "y", "points", "fns", "params", "residuals", "readouts"]);
    expect(plotSpecErrors(REG)).toEqual([]);
  });
  it("unknown key", () => {
    const e = plotSpecErrors({ ...REG, zoom: true });
    expect(e).toHaveLength(1);
    expect(e[0]).toContain('unknown key "zoom"');
  });
  it("bad range", () => {
    expect(has(plotSpecErrors({ ...REG, x: [5, 1] }), '"x" must be [min, max] with min < max')).toBe(true);
  });
  it("draws nothing", () => {
    const { points, fns, ...rest } = REG;
    expect(has(plotSpecErrors(rest), "draws nothing")).toBe(true);
  });
  it("bad param names", () => {
    for (const n of ["x", "points", "1a"]) {
      const e = plotSpecErrors({ ...REG, params: { [n]: { min: 0, max: 1, step: 0.1, value: 0 } } });
      expect(has(e, "not a valid param name")).toBe(true);
    }
  });
  it("bad param values", () => {
    const e1 = plotSpecErrors({ ...REG, params: { m: { min: 0, max: 1, step: 0.1, value: 5 } } });
    expect(has(e1, "m")).toBe(true);
    const e2 = plotSpecErrors({ ...REG, params: { m: { min: 0, max: 1, step: 0, value: 0 } } });
    expect(has(e2, "m")).toBe(true);
  });
});

describe("compilePlot / eval", () => {
  it("compiles and evaluates", () => {
    const c = compilePlot(REG);
    expect(c.names).toEqual(["m", "b"]);
    expect(c.fns[0](2, [0.5, 0])).toBe(1);
    const mean = REG.points.reduce((s, [x, y]) => s + (y - x) ** 2, 0) / REG.points.length;
    expect(c.readouts[0].label).toBe("MSE");
    expect(c.readouts[0].f([1, 0])).toBeCloseTo(mean);
  });
  it("syntax error names the string", () => {
    expect(() => compilePlot({ ...REG, fns: [{ fn: "m * x +" }] })).toThrow(/m \* x \+/);
  });
  it("eval errors", () => {
    const ev = (patch) => { const s = { ...REG, ...patch }; return plotEvalErrors(s, compilePlot(s)); };
    expect(has(ev({ readouts: [{ label: "L", expr: "mm * 2" }] }), "mm is not defined")).toBe(true);
    expect(has(ev({ readouts: [{ label: "L", expr: "'a'" }] }), "not a finite number")).toBe(true);
    expect(has(ev({ readouts: [{ label: "L", expr: "0/0" }] }), "not a finite number")).toBe(true);
    expect(ev({ x: [0, 4], fns: [{ fn: "1 / x" }], residuals: false, readouts: [] })).toEqual([]);
    expect(has(ev({ fns: [{ fn: "0/0" }] }), "never finite")).toBe(true);
  });
  it("formatReadout", () => {
    expect(formatReadout(0.5)).toBe("0.5");
    expect(formatReadout(2)).toBe("2");
    expect(formatReadout(1.23456)).toBe("1.235");
    expect(formatReadout(-1.234)).toBe("-1.234");
  });
  it("formatReadout never shows negative zero", () => {
    expect(formatReadout(-0.0001)).toBe("0");
    expect(formatReadout(-0)).toBe("0");
    expect(formatReadout(-0.002)).toBe("-0.002");
  });
});

describe("build plot block", () => {
  const lesson = { id: "x1a", title: "T", src: "src/x.md", topic: { title: "Topic" } };
  const page = (body) => renderLesson("---\nid: x1a\n---\n" + body, lesson);
  const plot = (spec, pre = "Move $m$.\n") => `::: plot #03\n${pre}\`\`\`json\n${JSON.stringify(spec)}\n\`\`\`\n:::\n`;
  it("renders", () => {
    const html = page(plot(REG));
    expect(html).toContain('data-block="plot" id="x1a-03"');
    expect(html).toContain('<div class="tag">Explore</div>');
    expect(html).toMatch(/class="caption"[^]*katex/);
    const m = html.match(/<script type="application\/json">([^]*?)<\/script>/);
    expect(JSON.parse(m[1])).toEqual(REG);
  });
  it("bad readout reports block and line", () => {
    const bad = { ...REG, readouts: [{ label: "L", expr: "typo" }] };
    let err;
    try { page(plot(bad)); } catch (e) { err = e; }
    expect(err).toBeTruthy();
    expect(String(err.message)).toContain("#03 plot:");
    expect(String(err.message)).toContain("typo is not defined");
    expect(err.line).toBe(4);
  });
  it("fence count", () => {
    const f = "```json\n" + JSON.stringify(REG) + "\n```\n";
    expect(() => page(`::: plot #03\n${f}${f}:::\n`)).toThrow(/more than one/);
    expect(() => page(`::: plot #03\ncap\n:::\n`)).toThrow(/needs a/);
  });
});
