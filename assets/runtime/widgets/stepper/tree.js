// Tree kind: pure layout (no DOM). Task 5 adds the SVG renderer on top of layoutTree/stripLayout.
import { parseLevel, treeShape } from "../../stepper-spec.js";

const cache = new WeakMap(); // ctx.states → { depth, runOf, runs, slots }

// Nodes-form runs: maximal stretches of steps whose union of id → parent / side stays conflict-free.
function buildRuns(states) {
  const runs = [], runOf = [];
  let run = null;
  states.forEach((st, i) => {
    if (!st || !Array.isArray(st.nodes)) { runOf[i] = -1; run = null; return; }
    const seen = new Set();
    const entries = [];
    for (const n of st.nodes) {
      const id = String(n && n.id);
      if (seen.has(id)) continue;
      seen.add(id);
      entries.push([id, n.parent == null ? null : String(n.parent), n.side]);
    }
    const conflict = run && entries.some(([id, p, sd]) => run.parent.has(id) && (run.parent.get(id) !== p || run.side.get(id) !== sd));
    if (!run || conflict) { run = { parent: new Map(), side: new Map(), order: [] }; runs.push(run); }
    for (const [id, p, sd] of entries) {
      if (run.parent.has(id)) continue;
      run.parent.set(id, p);
      run.side.set(id, sd);
      run.order.push(id);
    }
    runOf[i] = runs.length - 1;
  });
  return { runs: runs.map(placeRun), runOf };
}

// One layout over the union of a run's nodes, in first-appearance order.
// Binary nodes (any child with a side) use in-order slots; others centre over their children.
function placeRun(run) {
  const children = new Map(), roots = [];
  for (const id of run.order) {
    const p = run.parent.get(id);
    if (p !== null && run.parent.has(p)) {
      if (!children.has(p)) children.set(p, []);
      children.get(p).push(id);
    } else roots.push(id);
  }
  const slot = new Map(), depth = new Map();
  let next = 0, maxDepth = 0;
  const isSided = (k) => run.side.get(k) === "L" || run.side.get(k) === "R";
  const place = (id, d) => {
    if (slot.has(id) || depth.has(id)) return;
    depth.set(id, d);
    maxDepth = Math.max(maxDepth, d);
    const kids = (children.get(id) || []).filter((k) => !depth.has(k));
    if (kids.some(isSided)) {
      const left = kids.filter((k) => run.side.get(k) === "L"), right = kids.filter((k) => run.side.get(k) === "R");
      for (const k of kids) if (!isSided(k)) (left.length ? right : left).push(k);
      for (const k of left) place(k, d + 1);
      slot.set(id, next++);
      for (const k of right) place(k, d + 1);
    } else if (kids.length) {
      for (const k of kids) place(k, d + 1);
      const placed = kids.filter((k) => slot.has(k));
      slot.set(id, placed.length ? (slot.get(placed[0]) + slot.get(placed[placed.length - 1])) / 2 : next++);
    } else slot.set(id, next++);
  };
  for (const id of roots) place(id, 0);
  for (const id of run.order) place(id, 0); // nodes cut off by a cycle: drawn as extra roots
  return { slot, depth, width: next, maxDepth };
}

function sizing(states) {
  let hit = cache.get(states);
  if (hit) return hit;
  let depth = 0;
  for (const st of states) if (st && (st.level !== undefined) !== (st.nodes !== undefined)) depth = Math.max(depth, treeShape(st).depth);
  const { runs, runOf } = buildRuns(states);
  const slots = Math.max(1, ...runs.map((r) => r.width));
  hit = { depth, runs, runOf, slots };
  cache.set(states, hit);
  return hit;
}

export function layoutTree(state, ctx) {
  const states = ctx && Array.isArray(ctx.states) ? ctx.states : [state];
  const i = ctx && Array.isArray(ctx.states) ? ctx.i : 0;
  const size = sizing(states);
  if (Array.isArray(state.level)) {
    const slots = 2 ** size.depth;
    const nodes = [], edges = [];
    for (const n of parseLevel(state.level).nodes) {
      const span = slots / 2 ** n.depth;
      nodes.push({ key: String(n.key), label: n.label, depth: n.depth, slot: (n.pos - (2 ** n.depth - 1)) * span + span / 2 - 0.5 });
      if (n.parentKey !== null) edges.push([String(n.parentKey), String(n.key)]);
    }
    return { nodes, edges, slots, depth: size.depth };
  }
  const run = size.runs[size.runOf[i]];
  const nodes = [], edges = [], ids = new Set();
  if (run && Array.isArray(state.nodes)) {
    const offset = (size.slots - run.width) / 2;
    for (const n of state.nodes) ids.add(String(n && n.id));
    const done = new Set();
    for (const n of state.nodes) {
      const id = String(n && n.id);
      if (done.has(id) || !run.slot.has(id)) continue;
      done.add(id);
      nodes.push({ key: id, label: n.label == null ? id : String(n.label), depth: run.depth.get(id), slot: run.slot.get(id) + offset });
      if (n.parent != null && ids.has(String(n.parent))) edges.push([String(n.parent), id]);
    }
  }
  return { nodes, edges, slots: size.slots, depth: size.depth };
}

// The backing-array strip under a level-form tree: fixed 32 px cells, 8 per row.
export function stripLayout(n) {
  const perRow = 8;
  const cells = Array.from({ length: n }, (_, i) => ({ i, row: Math.floor(i / perRow), col: i % perRow }));
  return { cell: 32, perRow, rows: Math.ceil(n / perRow), cells };
}
