import { describe, expect, it } from "vitest";
import { KIND_CHECKS, STEPPER_KINDS, gridStateErrors, stepperErrors } from "../assets/runtime/stepper-spec.js";
import { layoutGrid } from "../assets/runtime/widgets/stepper/grid.js";

const C = (r, c) => Array.from({ length: r }, () => Array(c).fill(""));
const G = (over = {}) => ({ cells: C(3, 4), ...over });

describe("gridStateErrors", () => {
  it("is a registered kind with a check", () => {
    expect(STEPPER_KINDS).toContain("grid");
    expect(KIND_CHECKS.grid).toBe(gridStateErrors);
  });
  it("accepts a valid grid", () => {
    expect(gridStateErrors(G({ rowHeads: ["a", "b", "c"], colHeads: ["w", "x", "y", "z"], active: [1, 1], deps: [[0, 0], [0, 1]], mark: [[2, 3]], visited: [[0, 0]], path: [[0, 0], [1, 1]], style: { "0,0": "pruned", "1,1": "ghost" }, rowPtr: { i: 2 }, colPtr: { j: 3 } }))).toEqual([]);
  });
  it("needs cells, rectangular, at most 7×7", () => {
    expect(gridStateErrors({})).toEqual(['needs "cells" (rows of values)']);
    expect(gridStateErrors({ cells: [] })).toEqual(['needs "cells" (rows of values)']);
    expect(gridStateErrors({ cells: "x" })).toEqual(['needs "cells" (rows of values)']);
    expect(gridStateErrors({ cells: [[1, 2], [3]] })).toEqual(["row 1 has 1 cells, row 0 has 2"]);
    expect(gridStateErrors({ cells: [[1], 5] })).toEqual(["row 1 must be an array"]);
    expect(gridStateErrors({ cells: C(8, 3) })).toContain("8×3 cells: at most 7×7");
    expect(gridStateErrors({ cells: C(3, 8) })).toContain("3×8 cells: at most 7×7");
    expect(gridStateErrors({ cells: C(7, 7) })).toEqual([]);
  });
  it("heads match the dimensions", () => {
    expect(gridStateErrors(G({ rowHeads: ["a"] }))).toEqual(["rowHeads has 1 labels for 3 rows"]);
    expect(gridStateErrors(G({ colHeads: ["a"] }))).toEqual(["colHeads has 1 labels for 4 columns"]);
  });
  it("coordinates must be inside the grid", () => {
    expect(gridStateErrors(G({ active: [3, 0] }))).toEqual(["active [3,0] is outside the grid"]);
    expect(gridStateErrors(G({ mark: [[0, 4]] }))).toEqual(["mark [0,4] is outside the grid"]);
    expect(gridStateErrors(G({ deps: [[-1, 0]], active: [0, 0] }))).toEqual(["deps [-1,0] is outside the grid"]);
    expect(gridStateErrors(G({ visited: [[9, 9]] }))).toEqual(["visited [9,9] is outside the grid"]);
    expect(gridStateErrors(G({ path: [[0, 0], [0, 7]] }))).toEqual(["path [0,7] is outside the grid"]);
  });
  it('"deps" needs "active"', () => {
    expect(gridStateErrors(G({ deps: [[0, 0]] }))).toEqual(['"deps" needs "active"']);
  });
  it("style keys and values", () => {
    expect(gridStateErrors(G({ style: { x: "ghost" } }))).toEqual(['style key "x" must be "r,c"']);
    expect(gridStateErrors(G({ style: { "0,0": "bold" } }))).toEqual(['style "0,0" must be pruned|ghost']);
    expect(gridStateErrors(G({ style: { "5,0": "ghost" } }))).toEqual(["style [5,0] is outside the grid"]);
  });
  it("pointers must be inside the grid", () => {
    expect(gridStateErrors(G({ rowPtr: { i: 9 } }))).toEqual(["rowPtr i = 9 is outside the grid"]);
    expect(gridStateErrors(G({ colPtr: { j: 4 } }))).toEqual(["colPtr j = 4 is outside the grid"]);
  });
  it("does not throw on malformed input", () => {
    for (const bad of [undefined, null, 5, { cells: null }, { cells: [null, [1]] }, G({ active: "x", mark: 3, deps: "q", visited: {}, path: [null, 5], style: [], rowPtr: 4, colPtr: [] })]) {
      expect(() => gridStateErrors(bad)).not.toThrow();
    }
  });
  it("runs per step with carry-over", () => {
    const errs = stepperErrors("grid", { steps: [{ state: { cells: C(2, 2) } }, { state: { active: [0, 0], deps: [[0, 5]] } }] });
    expect(errs).toEqual([{ step: 2, level: "error", msg: "deps [0,5] is outside the grid" }]);
  });
});

describe("grid rows", () => {
  it("rows must be arrays", () => {
    expect(gridStateErrors({ cells: ["ab", "cd"] })).toEqual(["row 0 must be an array", "row 1 must be an array"]);
    expect(gridStateErrors({ cells: [[1, 2], "x"] })).toEqual(["row 1 must be an array"]);
  });
});

describe("layoutGrid", () => {
  it("keeps 7×7 with one-char pointers inside the 358 px ruling", () => {
    const L = layoutGrid({ cells: C(7, 7), rowHeads: Array(7).fill("a"), colHeads: Array(7).fill("b"), rowPtr: { i: 0 }, colPtr: { j: 0 } });
    expect(L.W).toBeLessThanOrEqual(358);
  });
  it("sizes the row-pointer band from the longest joined label", () => {
    const one = layoutGrid({ cells: C(2, 2), rowPtr: { i: 0 } });
    const joined = layoutGrid({ cells: C(2, 2), rowPtr: { i: 0, j: 0 } }); // "i,j"
    const long = layoutGrid({ cells: C(2, 2), rowPtr: { lo: 0, hi: 1 } });
    expect(one.W).toBe(16 + 2 * 42 + 16);
    expect(joined.W - one.W).toBe(Math.ceil(3 * 7.2) + 8 - 16);
    expect(long.W).toBe(Math.ceil(2 * 7.2) + 8 + 2 * 42 + 16);
  });
  it("fits 7×7 with heads in 343 px", () => {
    const L = layoutGrid({ cells: C(7, 7), rowHeads: Array(7).fill("a"), colHeads: Array(7).fill("b") });
    expect(L.W).toBeLessThanOrEqual(343);
    expect(L).toMatchObject({ cell: 42, headW: 28, headH: 28, W: 28 + 7 * 42 + 16, H: 28 + 7 * 42 + 16 });
    expect(L.x(0)).toBe(8 + 28);
    expect(L.y(1)).toBe(8 + 28 + 42);
  });
  it("omits head bands when heads are absent", () => {
    const L = layoutGrid({ cells: [[1, 2], [3, 4]] });
    expect([L.headW, L.headH, L.x(0), L.y(0), L.W, L.H]).toEqual([0, 0, 8, 8, 100, 100]);
  });
  it("pointer bands add 16 px: rowPtr left of the heads, colPtr above them", () => {
    const L = layoutGrid({ cells: C(2, 3), rowHeads: ["a", "b"], colHeads: ["x", "y", "z"], rowPtr: { i: 0 }, colPtr: { j: 0 } });
    expect(L.W).toBe(16 + 28 + 3 * 42 + 16);
    expect(L.H).toBe(16 + 28 + 2 * 42 + 16);
    expect(L.x(0)).toBe(8 + 16 + 28);
    expect(L.y(0)).toBe(8 + 16 + 28);
    expect(layoutGrid({ cells: C(2, 3), rowPtr: { i: 0 } }).H).toBe(2 * 42 + 16);
  });
  it("does not throw on bad cells", () => {
    expect(() => layoutGrid({})).not.toThrow();
    expect(layoutGrid({ cells: [[1, 2, 3]] }).W).toBe(3 * 42 + 16);
  });
});
