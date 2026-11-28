import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as S from "../assets/runtime/stats.js";
import * as P from "../assets/runtime/progress.js";

// Minimal localStorage for node.
beforeEach(() => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k),
  };
});

afterEach(() => { vi.unstubAllGlobals(); });

describe("progress store", () => {
  it("does not write on fixture pages", () => {
    vi.stubGlobal("document", { body: { dataset: { fixture: "" } } });
    P.recordBlock("fx-01", true);
    expect(localStorage.getItem(P.KEY)).toBeNull();
  });

  it("starts empty", () => {
    expect(P.load()).toEqual({ version: 3, lessons: {}, blocks: {}, cards: {} });
  });

  it("migrates v2 read-lesson arrays", () => {
    localStorage.setItem(P.LEGACY_KEY, JSON.stringify(["1a", "1b"]));
    const p = P.load();
    expect(Object.keys(p.lessons)).toEqual(["1a", "1b"]);
    expect(p.lessons["1a"].read).toBeTruthy();
    expect(localStorage.getItem(P.KEY)).toContain('"version":3');
  });

  it("records blocks and computes lesson status", () => {
    P.touchLesson("1f", { exercise: 2, recall: 1 });
    P.recordBlock("1f-05", false);
    P.recordBlock("1f-05", true);
    P.recordBlock("1f-06", true);
    let st = P.lessonStatus(P.load(), "1f");
    expect(st).toMatchObject({ read: false, passed: 2, total: 2, complete: true });
    expect(P.load().blocks["1f-05"].attempts).toBe(2);
    P.markRead("1f");
    st = P.lessonStatus(P.load(), "1f");
    expect(st.complete).toBe(true);
  });

  it("counts only exercise ids", () => {
    P.recordBlock("d1b-03", true);
    P.recordBlock("d1b-05", true);
    P.recordBlock("d1b-08", true);
    const st = P.lessonStatus(P.load(), "d1b", ["d1b-08", "d1b-09"]);
    expect(st).toMatchObject({ passed: 1, total: 2, complete: false, started: true });
  });

  it("is done when every exercise passes, without the read tick", () => {
    P.recordBlock("d1b-08", true); P.recordBlock("d1b-09", true);
    expect(P.lessonStatus(P.load(), "d1b", ["d1b-08", "d1b-09"]).complete).toBe(true);
  });

  it("no-exercise lesson is done only by the read tick", () => {
    expect(P.lessonStatus(P.load(), "x1a", []).complete).toBe(false);
    P.markRead("x1a");
    expect(P.lessonStatus(P.load(), "x1a", [])).toMatchObject({ complete: true, total: 0, passed: 0 });
  });

  it("complete requires read when totals are unknown", () => {
    P.markRead("2a");
    expect(P.lessonStatus(P.load(), "2a")).toMatchObject({ read: true, total: null, complete: true });
  });

  it("spaces recall cards", () => {
    const t0 = new Date("2026-01-01T00:00:00Z");
    P.gradeCard("1f-08#0", "good", t0);
    expect(P.load().cards["1f-08#0"].interval).toBe(1);
    expect(P.isCardDue(P.load(), "1f-08#0", t0)).toBe(false);
    expect(P.isCardDue(P.load(), "1f-08#0", new Date("2026-01-02T00:00:01Z"))).toBe(true);
    P.gradeCard("1f-08#0", "good", t0);
    expect(P.load().cards["1f-08#0"].interval).toBe(3);
    P.gradeCard("1f-08#0", "again", t0);
    expect(P.load().cards["1f-08#0"].interval).toBe(0);
    expect(P.isCardDue(P.load(), "1f-08#0", new Date(t0.getTime() + 11 * 60 * 1000))).toBe(true);
  });

  it("round-trips export/import", () => {
    P.markRead("3a");
    const json = P.exportJSON();
    P.reset();
    expect(P.load().lessons).toEqual({});
    P.importJSON(json);
    expect(P.load().lessons["3a"].read).toBeTruthy();
    expect(() => P.importJSON('{"version":2}')).toThrow();
  });

  it("setPosition stores at", () => {
    P.setPosition("d1b", "d1b-05");
    expect(P.load().lessons.d1b.at).toBe("d1b-05");
    expect(P.load().lessons.d1b.opened).toBeTruthy();
  });

  it("recordBlock dispatches progress:block when a document exists", () => {
    const seen = [];
    vi.stubGlobal("CustomEvent", class { constructor(type, init) { this.type = type; this.detail = init.detail; } });
    vi.stubGlobal("document", { dispatchEvent: e => seen.push([e.type, e.detail]) });
    P.recordBlock("d1b-03", true);
    expect(seen).toEqual([["progress:block", { id: "d1b-03" }]]);
  });

  it("exports with at re-import; a v3 export without at imports unchanged", () => {
    P.setPosition("d1b", "d1b-05");
    const json = P.exportJSON();
    P.reset();
    P.importJSON(json);
    expect(P.load().lessons.d1b.at).toBe("d1b-05");
    const old = { version: 3, lessons: { d1b: { read: null, opened: "2026-11-01T00:00:00.000Z", counts: {} } }, blocks: {}, cards: {} };
    const before = P.lessonStatus(old, "d1b");
    P.importJSON(JSON.stringify(old));
    expect(P.load().lessons.d1b.at).toBeUndefined();
    expect(P.lessonStatus(P.load(), "d1b")).toEqual(before);
  });

  it("load survives a throwing localStorage", () => {
    vi.stubGlobal("localStorage", { getItem() { throw new Error("denied"); }, setItem() { throw new Error("denied"); } });
    expect(P.load()).toEqual(P.empty());
  });

  it("load and importJSON normalise odd-shaped v3 stores", () => {
    const odd = { version: 3, lessons: [1], blocks: { "x-01": null, "x-02": { passed: true, attempts: 1 } }, cards: null };
    localStorage.setItem(P.KEY, JSON.stringify(odd));
    const p = P.load();
    expect(p.lessons).toEqual({});
    expect(p.cards).toEqual({});
    expect(Object.keys(p.blocks)).toEqual(["x-02"]);
    const data = { lessons: {}, order: [], courses: {} };
    expect(() => { S.dueCards(p, data); S.newCards(p, data); S.recentExercises(p, data); S.reviewHealth(p, data); }).not.toThrow();

    for (const bad of [{ cards: null }, { cards: { "x#0": null } }, { blocks: { "d1a-08": null } }]) {
      const q = P.importJSON(JSON.stringify({ version: 3, ...bad }));
      expect(q.cards && q.blocks && q.lessons).toBeTruthy();
      expect(Object.values(q.cards).every(c => c && typeof c === "object")).toBe(true);
      expect(Object.values(q.blocks).every(c => c && typeof c === "object")).toBe(true);
      expect(() => P.recordBlock("z-01", true)).not.toThrow();
      expect(() => P.gradeCard("z-01#0", "good")).not.toThrow();
    }
  });
});
