import { describe, expect, it } from "vitest";
import { empty } from "../assets/runtime/progress.js";
import * as S from "../assets/runtime/stats.js";

const data = {
  lessons: {
    a1a: { id: "a1a", path: "x", title: "A1a", course: "a", module: "m", exercises: [{ id: "a1a-02", kind: "exercise" }, { id: "a1a-03", kind: "exercise" }], cards: 2 },
    a1b: { id: "a1b", path: "x", title: "A1b", course: "a", module: "m", exercises: [{ id: "a1b-04", kind: "exercise" }], cards: 1 },
    b1a: { id: "b1a", path: "x", title: "B1a", course: "b", module: "m", exercises: [], cards: 0 },
  },
  order: ["a1a", "a1b", "b1a"],
  courses: { a: { title: "A", url: "a/", lessons: ["a1a", "a1b"] }, b: { title: "B", url: "b/", lessons: ["b1a"] } },
};
const at = new Date(2026, 10, 27, 12);
const iso = (d, h = 12) => new Date(2026, 10, d, h).toISOString();

describe("orphan card keys", () => {
  it("ignores cards whose key is not in the lesson's cardKeys", () => {
    const d = { ...data, lessons: { ...data.lessons, a1a: { ...data.lessons.a1a, cardKeys: ["a1a-05#0", "a1a-05#1"] } } };
    const p = empty();
    const due = iso(26);
    p.cards["a1a-05#0"] = { due, interval: 1, reps: 1, lastGrade: "good" };
    p.cards["a1a-09#0"] = { due, interval: 1, reps: 1, lastGrade: "good" }; // block removed
    p.cards["a1a-05#7"] = { due, interval: 1, reps: 1, lastGrade: "good" }; // card removed
    expect(S.dueCards(p, d, at)).toEqual(["a1a-05#0"]);
    expect(S.reviewHealth(p, d, at)).toMatchObject({ inRotation: 1, dueNow: 1 });
    expect(S.newCards(p, d)).toBe(2); // 3 total - 1 known
  });
});

describe("continueTarget at", () => {
  const d = {
    lessons: { x1a: { id: "x1a", path: "x", title: "X", course: "a", module: "m", exercises: [], cards: 0, outline: [{ id: "x1a-01", n: 1, text: "One" }, { id: "x1a-02", n: 2, text: "Two" }] } },
    order: ["x1a"],
  };
  it("carries at", () => {
    const p = empty();
    p.lessons.x1a = { read: null, opened: iso(27), counts: {}, at: "x1a-02" };
    expect(S.continueTarget(p, d)).toMatchObject({ id: "x1a", at: "x1a-02" });
  });
  it("drops a stale at", () => {
    const p = empty();
    p.lessons.x1a = { read: null, opened: iso(27), counts: {}, at: "x1a-99" };
    expect(S.continueTarget(p, d).at).toBeNull();
  });
});

describe("portal stats", () => {
  it("stats on empty progress", () => {
    const p = empty();
    expect(S.continueTarget(p, data)).toEqual({ id: "a1a", fresh: true, at: null });
    expect(S.courseStats(p, data, "a", at)).toEqual({ lessonsDone: 0, lessons: 2, exercisesPassed: 0, exercises: 3, due: 0 });
    expect(S.dueCards(p, data, at)).toEqual([]);
    expect(S.newCards(p, data)).toBe(3);
    expect(S.recentExercises(p, data)).toEqual([]);
    expect(S.reviewHealth(p, data, at)).toEqual({ inRotation: 0, dueNow: 0, lastGood: null });
  });

  it("continue prefers the most recently active unfinished lesson", () => {
    const p = empty();
    p.lessons.a1a = { read: null, opened: iso(26), counts: {} };
    p.blocks["a1b-04"] = { passed: false, attempts: 1, lastSeen: iso(27) };
    expect(S.continueTarget(p, data)).toEqual({ id: "a1b", fresh: false, at: null });
    expect(S.lessonState(p, data.lessons.a1b)).toMatchObject({ state: "started", passed: 0, total: 1, lastActive: iso(27) });

    const q = empty();
    for (const b of ["a1a-02", "a1a-03", "a1b-04"]) q.blocks[b] = { passed: true, attempts: 1, lastSeen: iso(27) };
    q.lessons.b1a = { read: iso(27), opened: iso(27), counts: {} };
    expect(S.continueTarget(q, data)).toBeNull();
    expect(S.lessonState(q, data.lessons.a1a).state).toBe("done");
  });

  it("lessonState distinguishes read from done", () => {
    const p = empty();
    p.lessons.a1a = { read: iso(27), opened: iso(27), counts: {} };
    expect(S.lessonState(p, data.lessons.a1a).state).toBe("read");
    expect(S.lessonState(p, data.lessons.a1b).state).toBe("new");
  });

  it("due counts only seen cards past due", () => {
    const p = empty();
    p.cards["a1a-05#0"] = { due: new Date(at.getTime() - 3600e3).toISOString(), interval: 1, reps: 1, lastGrade: "good" };
    p.cards["a1a-05#1"] = { due: new Date(at.getTime() + 24 * 3600e3).toISOString(), interval: 1, reps: 1, lastGrade: "again" };
    expect(S.dueCards(p, data, at)).toEqual(["a1a-05#0"]);
    expect(S.newCards(p, data)).toBe(1);
    expect(S.reviewHealth(p, data, at)).toEqual({ inRotation: 2, dueNow: 1, lastGood: 0.5 });
    expect(S.courseStats(p, data, "a", at).due).toBe(1);
  });

  it("recent exercises skip playgrounds and sort newest first", () => {
    const p = empty();
    p.blocks["a1a-01"] = { passed: true, attempts: 1, lastSeen: iso(27) };
    p.blocks["a1a-02"] = { passed: true, attempts: 1, lastSeen: iso(25) };
    p.blocks["a1b-04"] = { passed: false, attempts: 2, lastSeen: iso(26) };
    const r = S.recentExercises(p, data);
    expect(r.map(x => x.blockId)).toEqual(["a1b-04", "a1a-02"]);
    expect(r[0]).toMatchObject({ lessonId: "a1b", kind: "exercise", passed: false, attempts: 2 });
    expect(S.recentExercises(p, data, 1)).toHaveLength(1);
  });

  it("ignores unknown ids", () => {
    const p = empty();
    p.blocks["1f-06"] = { passed: true, attempts: 1, lastSeen: iso(27) };
    p.cards["zz1-01#0"] = { due: iso(1), interval: 1, reps: 1, lastGrade: "good" };
    p.lessons["1f"] = { read: iso(27), opened: iso(27), counts: {} };
    expect(S.continueTarget(p, data)).toEqual({ id: "a1a", fresh: true, at: null });
    expect(S.courseStats(p, data, "a", at)).toEqual({ lessonsDone: 0, lessons: 2, exercisesPassed: 0, exercises: 3, due: 0 });
    expect(S.dueCards(p, data, at)).toEqual([]);
    expect(S.newCards(p, data)).toBe(3);
    expect(S.recentExercises(p, data)).toEqual([]);
    expect(S.reviewHealth(p, data, at)).toEqual({ inRotation: 0, dueNow: 0, lastGood: null });
  });

  it("zero totals", () => {
    expect(S.pct(0, 0)).toBe(0);
    expect(S.pct(1, 4)).toBe(25);
    const p = empty();
    expect(S.courseStats(p, data, "b", at)).toMatchObject({ exercises: 0, lessonsDone: 0 });
    p.lessons.b1a = { read: iso(27), opened: iso(27), counts: {} };
    expect(S.courseStats(p, data, "b", at)).toMatchObject({ exercises: 0, lessonsDone: 1, lessons: 1 });
  });

  it("relativeDay", () => {
    expect(S.relativeDay(iso(27, 1), at)).toBe("today");
    expect(S.relativeDay(iso(26, 23), at)).toBe("yesterday");
    expect(S.relativeDay(iso(25), at)).toBe("25 Nov");
  });
});
