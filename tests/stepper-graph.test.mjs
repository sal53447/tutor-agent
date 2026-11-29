import { describe, expect, it } from "vitest";
import { edgeKey, graphSpecErrors, graphStateErrors, stepperErrors } from "../assets/runtime/stepper-spec.js";
import { clipToRim, layoutGraph } from "../assets/runtime/widgets/stepper/graph.js";

const N = (...ids) => ids.map((id) => ({ id, label: id }));
const G = (over = {}) => ({ directed: false, weighted: false, nodes: N("A", "B", "C"), edges: [["A", "B"], ["B", "C"]], ...over });

describe("graphSpecErrors", () => {
  it("accepts a valid graph", () => expect(graphSpecErrors(G())).toEqual([]));
  it("needs a graph", () => expect(graphSpecErrors(undefined)).toEqual(['stepper kind=graph needs a spec-level "graph"']));
  it("caps nodes and edges", () => {
    const ids = "ABCDEFGHIJK".split("");
    expect(graphSpecErrors(G({ nodes: N(...ids), edges: [] }))).toContain("11 nodes: at most 10");
    const many = ids.slice(0, 10), e2 = [];
    for (let i = 0; i < 10 && e2.length < 15; i++) for (let j = i + 1; j < 10 && e2.length < 15; j++) e2.push([many[i], many[j]]);
    expect(graphSpecErrors(G({ nodes: N(...many), edges: e2 }))).toContain("15 edges: at most 14");
  });
  it("duplicate node, unknown node, self-loop, duplicate edge", () => {
    expect(graphSpecErrors(G({ nodes: N("A", "B", "A"), edges: [] }))).toContain('duplicate node id "A"');
    expect(graphSpecErrors(G({ edges: [["A", "Z"]] }))).toContain('edge A-Z: unknown node "Z"');
    expect(graphSpecErrors(G({ edges: [["A", "A"]] }))).toContain("edge A-A: self-loops are not supported");
    expect(graphSpecErrors(G({ edges: [["A", "B"], ["A", "B"]] }))).toContain("duplicate edge A-B");
    expect(graphSpecErrors(G({ edges: [["A", "B"], ["B", "A"]] }))).toContain("duplicate edge B-A");
    expect(graphSpecErrors(G({ directed: true, edges: [["A", "B"], ["B", "A"]] }))).toEqual([]);
  });
  it("weights follow `weighted`", () => {
    expect(graphSpecErrors(G({ weighted: true, edges: [["A", "B", 2], ["B", "C"]] }))).toEqual(["weighted graph: edge B-C needs a number weight"]);
    expect(graphSpecErrors(G({ edges: [["A", "B", 2]] }))).toEqual(["unweighted graph: edge A-B has a weight"]);
  });
  it("placement", () => {
    const at = (id, x, y) => ({ id, label: id, x, y });
    expect(graphSpecErrors(G({ nodes: [at("A", 0, 0), { id: "B", label: "B" }, at("C", 1, 1)], edges: [] }))).toContain("give every node x and y, or none");
    expect(graphSpecErrors(G({ nodes: [at("A", 5, 0), at("B", 1, 4), at("C", 1.5, 1)], edges: [] }))).toEqual([
      'node "A": x must be an integer 0–4', 'node "B": y must be an integer 0–3', 'node "C": x must be an integer 0–4']);
    expect(graphSpecErrors(G({ nodes: [at("A", 1, 1), at("B", 1, 1), at("C", 2, 1)], edges: [] }))).toEqual(['nodes "A" and "B" share a spot']);
  });
});

describe("graphSpecErrors on malformed input", () => {
  it("nodes and edges must be arrays", () => {
    expect(graphSpecErrors({ nodes: {}, edges: [] })).toContain('"nodes" must be an array');
    expect(graphSpecErrors({ nodes: N("A", "B"), edges: "AB" })).toContain('"edges" must be an array');
  });
  it("nodes need an id", () => {
    expect(graphSpecErrors(G({ nodes: [null, { label: "x" }, ...N("A")], edges: [] }))).toEqual(['node 1 needs an "id"', 'node 2 needs an "id"']);
  });
  it("edges must be arrays", () => {
    expect(graphSpecErrors(G({ edges: ["AB"] }))).toEqual(["edge 1 must be an array [from, to]"]);
  });
  it("does not throw on a placed graph with a null node", () => {
    expect(() => graphSpecErrors({ nodes: [null, { id: "A", x: 0, y: 0 }], edges: [] })).not.toThrow();
  });
});

describe("edgeKey and graphStateErrors", () => {
  it('"B-A" names edge A-B in an undirected graph', () => {
    expect(edgeKey(G(), "B-A")).toBe("A-B");
    expect(edgeKey(G(), "A-B")).toBe("A-B");
    expect(edgeKey(G(), "A-C")).toBeNull();
    expect(graphStateErrors({ edges: { "B-A": "tree" } }, { graph: G() })).toEqual([]);
    const d = G({ directed: true });
    expect(edgeKey(d, "B-A")).toBeNull();
    expect(graphStateErrors({ edges: { "B-A": "tree" } }, { graph: d })).toEqual(['edge "B-A" is not an edge']);
  });
  it("checks keys and values", () => {
    const spec = { graph: G() };
    expect(graphStateErrors({ nodes: { Z: { state: "idle" } } }, spec)).toEqual(['node "Z" in nodes is not a node']);
    expect(graphStateErrors({ mark: ["Q"], active: "R" }, spec)).toEqual(['node "Q" in mark is not a node', 'node "R" in active is not a node']);
    expect(graphStateErrors({ nodes: { A: { state: "red" } } }, spec)).toEqual(['node state "A" must be idle|frontier|current|done|white|grey|black (got "red")']);
    expect(graphStateErrors({ nodes: { A: { badge: "3" } } }, spec)).toEqual([]);
    expect(graphStateErrors({ edges: { "A-B": "wat" } }, spec)).toEqual(['edge state "A-B" must be tree|relaxed|rejected|chosen|back (got "wat")']);
  });
  it("flags two names for one undirected edge, also across carried steps", () => {
    const spec = { graph: G() };
    expect(graphStateErrors({ edges: { "A-B": "tree", "B-A": "back" } }, spec)).toEqual(['edges "A-B" and "B-A" name the same edge']);
    const errs = stepperErrors("graph", { graph: G(), steps: [{ state: { edges: { "A-B": "tree" } } }, { state: { edges: { "B-A": "chosen" } } }] });
    expect(errs).toEqual([{ step: 2, level: "error", msg: 'edges "A-B" and "B-A" name the same edge' }]);
    const d = { graph: G({ directed: true, edges: [["A", "B"], ["B", "A"]] }) };
    expect(graphStateErrors({ edges: { "A-B": "tree", "B-A": "back" } }, d)).toEqual([]);
  });
  it("does not throw without a graph", () => {
    expect(graphStateErrors({ nodes: { A: {} } }, {})).toEqual([]);
    expect(graphStateErrors({}, undefined)).toEqual([]);
  });
  it("stepperErrors reports spec errors once at step 0", () => {
    const spec = { steps: [{ state: {} }, { state: { mark: ["A"] } }] };
    const errs = stepperErrors("graph", spec);
    expect(errs.filter((e) => e.msg.includes("needs a spec-level"))).toEqual([{ step: 0, level: "error", msg: 'stepper kind=graph needs a spec-level "graph"' }]);
    const ok = stepperErrors("graph", { graph: G(), steps: [{ state: { nodes: { A: { state: "bad" } } } }] });
    expect(ok).toEqual([{ step: 1, level: "error", msg: 'node state "A" must be idle|frontier|current|done|white|grey|black (got "bad")' }]);
  });
});

describe("layoutGraph", () => {
  it("places author coordinates on the 80×76 grid", () => {
    const g = G({ nodes: [{ id: "A", x: 0, y: 0 }, { id: "B", x: 2, y: 1 }, { id: "C", x: 4, y: 3 }], edges: [] });
    const L = layoutGraph(g);
    expect(L.pos.B).toEqual({ x: 196, y: 112 });
    expect([L.W, L.H]).toEqual([392, 300]);
    expect(L.pos.C).toEqual({ x: 356, y: 264 });
  });
  it("circle fallback puts the first node at the top", () => {
    const L = layoutGraph(G());
    expect(L.pos.A.x).toBe(L.W / 2);
    for (const id of ["B", "C"]) expect(L.pos[id].y).toBeGreaterThan(L.pos.A.y);
    expect(L.pos.B.x).toBeGreaterThan(L.pos.A.x); // clockwise
    expect(L.pos.A.y).toBeCloseTo(L.H / 2 - 110);
  });
  it("paired directed edges curve", () => {
    const g = G({ directed: true, edges: [["A", "B"], ["B", "A"], ["B", "C"]] });
    const e = layoutGraph(g).edges;
    expect(e.map((x) => x.curved)).toEqual([true, true, false]);
    expect(e[2]).toMatchObject({ key: "B-C", from: "B", to: "C" });
    expect(layoutGraph(G({ edges: [["A", "B"], ["B", "A"]].slice(0, 1) })).edges[0].curved).toBe(false);
  });
  it("clipToRim shortens both ends by r", () => {
    expect(clipToRim({ x: 0, y: 0 }, { x: 100, y: 0 }, 19)).toEqual({ x1: 19, y1: 0, x2: 81, y2: 0 });
  });
});
