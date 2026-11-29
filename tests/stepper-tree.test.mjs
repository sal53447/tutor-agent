import { describe, expect, it } from "vitest";
import { parseLevel, treeStateErrors } from "../assets/runtime/stepper-spec.js";
import { layoutTree, stripLayout } from "../assets/runtime/widgets/stepper/tree.js";

// Lay out every state of a trace; returns per step a map key → slot (and the raw layouts).
function layoutAll(states) {
  const outs = states.map((st, i) => layoutTree(st, { states, i }));
  const slots = outs.map((o) => Object.fromEntries(o.nodes.map((n) => [n.key, n.slot])));
  return { outs, slots };
}

describe("parseLevel", () => {
  it("parseLevel follows LeetCode, not heap indexing", () => {
    const { nodes, leftover } = parseLevel([1, null, 2, null, 3]);
    expect(nodes.map((n) => n.key)).toEqual([0, 2, 4]);
    expect(nodes.map((n) => n.pos)).toEqual([0, 2, 6]);
    expect(nodes.map((n) => n.depth)).toEqual([0, 1, 2]);
    expect(nodes.map((n) => n.parentKey)).toEqual([null, 0, 2]);
    expect(nodes.map((n) => n.label)).toEqual(["1", "2", "3"]);
    expect(leftover).toBe(0);
  });
  it("parseLevel matches heap indexing for a complete tree", () => {
    const { nodes } = parseLevel([3, 5, 4, 9, 8, 7, 2]);
    expect(nodes).toHaveLength(7);
    for (const n of nodes) expect(n.pos).toBe(n.key);
  });
  it("parseLevel counts leftovers", () => {
    expect(parseLevel([1, null, null, 5]).leftover).toBe(1);
  });
  it("is empty for an empty or null-rooted level", () => {
    expect(parseLevel([]).nodes).toEqual([]);
    expect(parseLevel([null]).nodes).toEqual([]);
  });
});

describe("treeStateErrors", () => {
  it("degenerate chain fits 4 levels", () => {
    expect(treeStateErrors({ level: [1, null, 2, null, 3, null, 4] })).toEqual([]);
    expect(treeStateErrors({ level: [1, null, 2, null, 3, null, 4, null, 5] })).toContain("5 levels: at most 4 fit a phone");
  });
  it("16 nodes is an error", () => {
    const level = Array.from({ length: 16 }, (_, i) => i + 1);
    expect(treeStateErrors({ level })).toContain("16 nodes: at most 15 fit a phone");
  });
  it("needs exactly one form", () => {
    expect(treeStateErrors({})).toEqual(['needs exactly one of "level" or "nodes"']);
    expect(treeStateErrors({ level: [1], nodes: [{ id: "a" }] })).toEqual(['needs exactly one of "level" or "nodes"']);
  });
  it("reports leftovers", () => {
    expect(treeStateErrors({ level: [1, null, null, 5] })).toContain("level has 1 value(s) after the last slot");
  });
  it("nodes form: unknown parent, cycle, two L children, bad style", () => {
    expect(treeStateErrors({ nodes: [{ id: "a" }, { id: "b", parent: "z" }] })).toEqual(['node "b" has unknown parent "z"']);
    expect(treeStateErrors({ nodes: [{ id: "r" }, { id: "a", parent: "b" }, { id: "b", parent: "a" }] })).toEqual([
      'node "a" is in a cycle',
    ]);
    expect(treeStateErrors({ nodes: [{ id: "y" }, { id: "a", parent: "y", side: "L" }, { id: "b", parent: "y", side: "L" }] })).toEqual([
      'node "y" has two "L" children',
    ]);
    expect(treeStateErrors({ nodes: [{ id: "a" }], style: { a: "faded" } })).toEqual(['style "a" must be pruned|end|ghost']);
    expect(treeStateErrors({ nodes: [{ id: "a" }, { id: "a" }] })).toEqual(['duplicate node id "a"']);
    expect(treeStateErrors({ nodes: [{ id: "a" }, { id: "b", parent: "a", side: "X" }] })).toEqual(['side must be "L" or "R"']);
  });
  it("forest: two roots are allowed", () => {
    expect(treeStateErrors({ nodes: [{ id: "a" }, { id: "b" }, { id: "c", parent: "a" }] })).toEqual([]);
  });
  it("showArray needs the level form", () => {
    expect(treeStateErrors({ nodes: [{ id: "a" }], showArray: true })).toEqual(['"showArray" needs the "level" form']);
    expect(treeStateErrors({ level: [1], showArray: true })).toEqual([]);
  });
  it("every referenced key must be a node", () => {
    const st = { level: [1, 2], mark: [5], active: 6, visited: [0, 7], style: { 8: "end" }, badge: { 9: "h=1" }, pointers: { p: 3 } };
    expect(treeStateErrors(st)).toEqual([
      "mark 5 is not a node",
      "active 6 is not a node",
      "visited 7 is not a node",
      "style 8 is not a node",
      "badge 9 is not a node",
      "pointer p = 3 is not a node",
    ]);
    expect(treeStateErrors({ nodes: [{ id: "a" }], mark: ["a"], active: "a", pointers: { cur: "a" }, badge: { a: 1 } })).toEqual([]);
  });
});

describe("layoutTree", () => {
  it("layoutTree keeps columns over a heap swap", () => {
    const { slots } = layoutAll([{ level: [3, 5, 4, 9, 8, 7, 2] }, { level: [3, 5, 2, 9, 8, 7, 4] }]);
    expect(Object.keys(slots[0])).toHaveLength(7);
    expect(slots[1]).toEqual(slots[0]);
  });
  it("layoutTree keeps columns when a level-form node is deleted", () => {
    const { slots } = layoutAll([{ level: [5, 3, 8, 1, 4] }, { level: [5, 3, 8, 1] }]);
    for (const k of ["0", "1", "2", "3"]) expect(slots[1][k]).toBe(slots[0][k]);
    expect(slots[1]["4"]).toBeUndefined();
  });
  it("layoutTree sizes for the deepest step", () => {
    const { outs } = layoutAll([{ level: [1, 2, 3] }, { level: [1, 2, null, 3, null, 4] }]);
    expect(outs[0].depth).toBe(3);
    expect(outs[1].depth).toBe(3);
    expect(outs[0].slots).toBe(8);
    expect(outs[1].slots).toBe(8);
  });
  it("places level-form slots from heap position, with edges", () => {
    const out = layoutTree({ level: [1, 2, 3] }, { states: [{ level: [1, 2, 3] }], i: 0 });
    expect(out.slots).toBe(2);
    expect(out.nodes.map((n) => n.slot)).toEqual([0.5, 0, 1]);
    expect(out.edges).toEqual([["0", "1"], ["0", "2"]]);
  });
  it("lone right child sits right of its parent", () => {
    const st = { nodes: [{ id: "r", label: "5" }, { id: "x", label: "7", parent: "r", side: "R" }] };
    const { slots, outs } = layoutAll([st]);
    expect(slots[0].x).toBeGreaterThan(slots[0].r);
    expect(outs[0].nodes.find((n) => n.key === "x").label).toBe("7");
    expect(outs[0].edges).toEqual([["r", "x"]]);
  });
  it("insert keeps other nodes still", () => {
    const bst = [
      { id: "50", label: "50" },
      { id: "30", label: "30", parent: "50", side: "L" },
      { id: "70", label: "70", parent: "50", side: "R" },
      { id: "20", label: "20", parent: "30", side: "L" },
      { id: "40", label: "40", parent: "30", side: "R" },
    ];
    const { slots } = layoutAll([{ nodes: bst }, { nodes: [...bst, { id: "60", label: "60", parent: "70", side: "L" }] }]);
    for (const id of ["50", "30", "70", "20", "40"]) expect(slots[1][id]).toBe(slots[0][id]);
    expect(slots[1]["60"]).toBeGreaterThan(slots[1]["50"]);
    expect(slots[1]["60"]).toBeLessThan(slots[1]["70"]);
  });
  it("rotation starts a new run, later steps stay stable", () => {
    // Insert into a right-leaning chain, then rotate left at a (b becomes the parent of a), then insert d.
    const states = [
      { nodes: [{ id: "a" }, { id: "b", parent: "a", side: "R" }] },
      { nodes: [{ id: "a" }, { id: "b", parent: "a", side: "R" }, { id: "c", parent: "b", side: "R" }] },
      { nodes: [{ id: "b" }, { id: "a", parent: "b", side: "L" }, { id: "c", parent: "b", side: "R" }] },
      { nodes: [{ id: "b" }, { id: "a", parent: "b", side: "L" }, { id: "c", parent: "b", side: "R" }, { id: "d", parent: "c", side: "R" }] },
    ];
    const { slots, outs } = layoutAll(states);
    expect(slots[0]).toEqual({ a: slots[1].a, b: slots[1].b });
    expect(slots[2]).not.toEqual(slots[1]);
    expect(slots[2].a).toBeLessThan(slots[2].b);
    expect(outs[2].nodes.find((n) => n.key === "a").depth).toBe(1);
    for (const id of ["a", "b", "c"]) expect(slots[3][id]).toBe(slots[2][id]);
    // Size is constant over every step.
    expect(new Set(outs.map((o) => o.slots)).size).toBe(1);
    expect(new Set(outs.map((o) => o.depth)).size).toBe(1);
  });
  it("a deleted node leaves a gap", () => {
    const full = [{ id: "r" }, { id: "a", parent: "r" }, { id: "b", parent: "r" }, { id: "c", parent: "r" }];
    const { slots } = layoutAll([{ nodes: full }, { nodes: full.filter((n) => n.id !== "b") }]);
    expect(slots[1]).toEqual({ r: slots[0].r, a: slots[0].a, c: slots[0].c });
  });
  it("forest roots sit side by side in list order", () => {
    const { slots } = layoutAll([{ nodes: [{ id: "a" }, { id: "b" }, { id: "c", parent: "a" }] }]);
    expect(slots[0].a).toBeLessThan(slots[0].b);
  });
  it("non-binary nodes centre over their children", () => {
    const { slots } = layoutAll([{ nodes: [{ id: "r" }, { id: "x", parent: "r" }, { id: "y", parent: "r" }] }]);
    expect(slots[0].x).toBeLessThan(slots[0].y);
    expect(slots[0].r).toBe((slots[0].x + slots[0].y) / 2);
  });
});

describe("stripLayout", () => {
  it("stripLayout wraps at 8", () => {
    const out = stripLayout(15);
    expect(out.cell).toBe(32);
    expect(out.perRow).toBe(8);
    expect(out.rows).toBe(2);
    expect(out.cells).toHaveLength(15);
    expect(out.cells[8]).toEqual({ i: 8, row: 1, col: 0 });
  });
});
