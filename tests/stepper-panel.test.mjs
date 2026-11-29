import { describe, it, expect } from "vitest";
import { panelModel } from "../assets/runtime/widgets/stepper/panel.js";

describe("panelModel", () => {
  it("marks new and duplicate items", () => {
    const m = panelModel({ lists: { queue: ["A", "B"] } }, { lists: { queue: ["A"] } });
    expect(m.lists[0].items).toEqual([{ text: "A", isNew: false }, { text: "B", isNew: true }]);
    const d = panelModel({ lists: { queue: ["A", "A"] } }, { lists: { queue: ["A"] } });
    expect(d.lists[0].items.map(x => x.isNew)).toEqual([false, true]);
  });
  it("keeps an empty list", () => {
    expect(panelModel({ lists: { queue: [] } }, {}).lists).toEqual([{ name: "queue", items: [] }]);
  });
  it("formats vars like the array kind", () => {
    const m = panelModel({ vars: { i: 3, s: "ab" } }, {});
    expect(m.vars).toBe("i = 3    s = ab");
    expect(m.varsChanged).toBe(true);
    expect(panelModel({ vars: { i: 3 } }, { vars: { i: 3 } }).varsChanged).toBe(false);
    expect(panelModel({}, {}).vars).toBe(null);
  });
  it("marks nothing new when there is no previous step (null prev)", () => {
    const m = panelModel({ lists: { queue: ["A"] }, vars: { i: 1 } }, null);
    expect(m.lists[0].items).toEqual([{ text: "A", isNew: false }]);
    expect(m.vars).toBe("i = 1");
    expect(m.varsChanged).toBe(false);
  });
});
