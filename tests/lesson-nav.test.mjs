import { describe, it, expect, vi } from "vitest";
import { currentIndex, outlineMark, resumeOffer, isTypingTarget, positionSaver } from "../assets/runtime/lesson-nav.js";

const outline = [1, 2, 3, 4].map(n => ({ id: `x1a-0${n}`, n, type: "concept", text: `Block ${n}` }));
const store = (at, blocks = {}) => ({ lessons: { x1a: { at } }, blocks, cards: {} });

describe("currentIndex", () => {
  it("returns the last block whose top is at or above the line", () => {
    expect(currentIndex([100, 400, 900], 50)).toBe(-1);
    expect(currentIndex([100, 400, 900], 400)).toBe(1);
    expect(currentIndex([100, 400, 900], 5000)).toBe(2);
    expect(currentIndex([100, 400, 900], 5000, false)).toBe(2);
  });
  it("makes the last block current at the page bottom", () => {
    expect(currentIndex([100, 400, 900], 50, true)).toBe(2);
    expect(currentIndex([-300, -50, 500], 70, true)).toBe(2);
    expect(currentIndex([], 70, true)).toBe(-1);
  });
});

describe("outlineMark", () => {
  it("marks exercises passed or tried", () => {
    expect(outlineMark(store(null, { "x1a-04": { passed: true, attempts: 1 } }), "x1a-04", "exercise")).toBe("passed");
    expect(outlineMark(store(null, { "x1a-04": { passed: false, attempts: 2 } }), "x1a-04", "exercise")).toBe("tried");
    expect(outlineMark(store(null), "x1a-04", "exercise")).toBeNull();
  });
  it("marks recorded steppers and playgrounds done", () => {
    expect(outlineMark(store(null, { "x1a-02": { passed: false, attempts: 1 } }), "x1a-02", "stepper")).toBe("done");
    expect(outlineMark(store(null, { "x1a-03": { passed: true, attempts: 1 } }), "x1a-03", "playground")).toBe("done");
  });
  it("leaves other blocks unmarked", () => {
    expect(outlineMark(store(null, { "x1a-01": { passed: true, attempts: 1 } }), "x1a-01", "concept")).toBeNull();
  });
});

describe("resumeOffer", () => {
  it("offers the stored block", () => {
    expect(resumeOffer(store("x1a-03"), "x1a", outline, "")).toEqual({ id: "x1a-03", n: 3, text: "Block 3" });
  });
  it("offers nothing with a hash, no position, the first block or a stale block", () => {
    expect(resumeOffer(store("x1a-03"), "x1a", outline, "#x1a-02")).toBeNull();
    expect(resumeOffer(store(undefined), "x1a", outline, "")).toBeNull();
    expect(resumeOffer(store("x1a-01"), "x1a", outline, "")).toBeNull();
    expect(resumeOffer(store("x1a-99"), "x1a", outline, "")).toBeNull();
    expect(resumeOffer({ lessons: {}, blocks: {}, cards: {} }, "x1a", outline, "")).toBeNull();
  });
});

describe("isTypingTarget", () => {
  const fake = hit => ({ closest: sel => (hit && sel.includes(hit) ? {} : null) });
  it("is true inside steppers, editors and inputs", () => {
    expect(isTypingTarget(fake(".st"))).toBe(true);
    expect(isTypingTarget(fake("textarea"))).toBe(true);
  });
  it("is false for the body", () => {
    expect(isTypingTarget(fake(null))).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});

describe("positionSaver", () => {
  const setup = () => {
    vi.useFakeTimers(); vi.setSystemTime(0);
    const saved = [];
    return { saved, s: positionSaver(id => saved.push(id), { interval: 1000 }) };
  };
  it("writes the first request at once and the latest one after the window", () => {
    const { saved, s } = setup();
    s.request("a"); s.request("b"); s.request("c");
    expect(saved).toEqual(["a"]);
    vi.advanceTimersByTime(1000);
    expect(saved).toEqual(["a", "c"]);
    vi.useRealTimers();
  });
  it("flush writes the pending id immediately and only once", () => {
    const { saved, s } = setup();
    s.request("a"); s.request("b");
    s.flush(); s.flush();
    vi.advanceTimersByTime(2000);
    expect(saved).toEqual(["a", "b"]);
    vi.useRealTimers();
  });
});
