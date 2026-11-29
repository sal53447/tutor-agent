import { describe, expect, it } from "vitest";
import { mergeState, resolveSteps, stepperErrors } from "../assets/runtime/stepper-spec.js";

const tree = (...states) => ({ steps: states.map((state) => ({ state })) });

describe("mergeState", () => {
  it("merges objects recursively, replaces arrays", () => {
    expect(mergeState({ badge: { a: "1" }, level: [1, 2] }, { badge: { b: "2" }, level: [3] })).toEqual({
      badge: { a: "1", b: "2" },
      level: [3],
    });
  });
  it("removes keys set to null at any depth", () => {
    expect(mergeState({ badge: { a: "1", b: "2" }, vars: { x: 1 } }, { badge: { a: null }, vars: null })).toEqual({
      badge: { b: "2" },
    });
  });
  it("strips nulls nested in a new object", () => {
    expect(mergeState({}, { badge: { a: null, b: "2" } })).toEqual({ badge: { b: "2" } });
    expect(mergeState({ badge: 5 }, { badge: { a: null, b: "2" } })).toEqual({ badge: { b: "2" } });
  });
  it("removes keys two levels deep", () => {
    expect(mergeState({ a: { b: { c: 1 }, d: 1 } }, { a: { b: null } })).toEqual({ a: { d: 1 } });
  });
  it("does not mutate its inputs", () => {
    const a = { badge: { a: "1" } };
    const b = { badge: { b: "2" } };
    mergeState(a, b);
    expect(a).toEqual({ badge: { a: "1" } });
    expect(b).toEqual({ badge: { b: "2" } });
  });
});

describe("resolveSteps", () => {
  it("drops one-step keys before merging", () => {
    const r = resolveSteps("tree", tree({ level: [1], mark: [0], active: 0 }, { badge: { 0: "x" } }));
    expect(r[0]).toEqual({ level: [1], mark: [0], active: 0 });
    expect(r[1]).toEqual({ level: [1], badge: { 0: "x" } });
  });
  it("leaves old kinds as written", () => {
    expect(resolveSteps("array", { steps: [{ state: { cells: [1] } }, { state: { mark: [0] } }] })).toEqual([
      { cells: [1] },
      { mark: [0] },
    ]);
  });
});

describe("stepperErrors", () => {
  it("flags an unknown key", () => {
    const e = stepperErrors("tree", tree({ level: [1], marks: [0] }));
    expect(e).toHaveLength(1);
    expect(e[0].step).toBe(1);
    expect(e[0].level).toBe("error");
    expect(e[0].msg).toMatch(/unknown key "marks"/);
  });
  it("warns on no visible change", () => {
    const same = { steps: [{ state: { level: [1] }, line: 1 }, { state: {}, line: 1 }] };
    expect(stepperErrors("tree", same)).toEqual([expect.objectContaining({ step: 2, level: "warn" })]);
    const diffLine = { steps: [{ state: { level: [1] }, line: 1 }, { state: {}, line: 2 }] };
    expect(stepperErrors("tree", diffLine)).toEqual([]);
    const diffMark = { steps: [{ state: { level: [1] }, line: 1 }, { state: { mark: [0] }, line: 1 }] };
    expect(stepperErrors("tree", diffMark)).toEqual([]);
  });
  it("is empty for old kinds", () => {
    expect(stepperErrors("queue", { steps: [{ state: { zzz: 1 } }, { state: { zzz: 1 } }] })).toEqual([]);
  });
  it("reports a carried pointer to a removed node (Task 4)", () => {
    const e = stepperErrors("tree", tree({ level: [1, 2, 3], pointers: { p: 2 } }, { level: [1, 2] }));
    expect(e).toEqual([expect.objectContaining({ step: 2, level: "error", msg: expect.stringMatching(/pointer p = 2 is not a node/) })]);
  });
});
