// Tree kind: pure layout (layoutTree, stripLayout) and the SVG renderer on top of it.
import { parseLevel, treeShape } from "../../stepper-spec.js";
import { h } from "../../ui.js";
import { s, text } from "./svg.js";
import { renderPanel } from "./panel.js";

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
      if (!n || typeof n !== "object") continue;
      const id = String(n.id);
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

// Most pointers that ever sit on one node/cell over the whole run (fixed room for stacked labels).
function maxStack(ctx, state) {
  let m = 0;
  for (const st of (ctx && ctx.states) || [state]) {
    const n = {};
    for (const v of Object.values((st && st.pointers) || {})) m = Math.max(m, (n[String(v)] = (n[String(v)] || 0) + 1));
  }
  return m;
}

const keySet = (v) => new Set((Array.isArray(v) ? v : v == null ? [] : [v]).map(String));

// Tree SVG (+ wrapped array strip for level form with showArray) + side panel.
export function renderTree(state, prev = {}, ctx = {}) {
  const L = layoutTree(state, ctx);
  const P = layoutTree(prev, ctx.states ? { ...ctx, i: ctx.i - 1 } : ctx);
  const prevLabel = new Map(P.nodes.map((n) => [n.key, n.label]));
  // A wide tree (a full 4-level tree has 8 leaf slots) gets narrower columns, so it shrinks less on a phone
  // and its 11-12 px badge and pointer text stays at 9 px or more on a 358 px stage.
  const narrow = L.slots > 6;
  const r = narrow ? 17 : 19, colW = narrow ? 40 : 50, rowH = 68, pad = 24;
  const stackMax = maxStack(ctx, state);
  const top = Math.max(0, stackMax - 1) * 14;
  const W = Math.min(760, Math.max(320, L.slots * colW + 2 * pad + 40));
  const treeH = top + pad + 8 + (L.depth + 1) * rowH - (rowH - 2 * r) + 12;
  const svg = s("svg", { viewBox: `0 0 ${W} ${treeH}`, class: "st-svg st-tree", style: `max-width: ${W}px` });
  const x0 = (W - L.slots * colW) / 2;
  const pos = new Map(L.nodes.map((n) => [n.key, { x: x0 + (n.slot + 0.5) * colW, y: top + pad + 8 + r + n.depth * rowH }]));
  const mark = keySet(state.mark), active = keySet(state.active), visited = keySet(state.visited);
  const styleOf = state.style || {}, badge = state.badge || {};
  const ptrs = Object.entries(state.pointers || {}).map(([k, v]) => [k, String(v)]);
  const prevPtr = prev.pointers || {};
  const hadPrev = !!(prev.level || prev.nodes);

  for (const [a, b] of L.edges) {
    const p = pos.get(a), q = pos.get(b);
    const dashed = styleOf[b] === "pruned" || styleOf[b] === "ghost";
    svg.appendChild(s("line", { x1: p.x, y1: p.y + r, x2: q.x, y2: q.y - r, class: "st-edge" + (dashed ? " dashed" : "") }));
  }
  for (const n of L.nodes) {
    const { x, y } = pos.get(n.key);
    const sty = styleOf[n.key];
    const isNew = prevLabel.has(n.key) ? prevLabel.get(n.key) !== n.label : hadPrev;
    const cls = "st-tnode" + (mark.has(n.key) ? " mark" : "") + (active.has(n.key) ? " active" : "") + (visited.has(n.key) ? " visited" : "")
      + (sty === "pruned" || sty === "end" || sty === "ghost" ? " " + sty : "") + (isNew ? " new" : "");
    svg.appendChild(s("g", { class: cls },
      sty === "end" ? s("circle", { cx: x, cy: y, r: r + 4, class: "st-ring" }) : null,
      s("circle", { cx: x, cy: y, r }),
      text(x, y, n.label, "", "middle")));
    if (badge[n.key] != null) svg.appendChild(text(x + r - 2, y + r - 2, String(badge[n.key]), "st-badge", "start"));
  }
  // Pointers sit to the upper right of their node; several on one node stack upwards.
  const stack = {};
  for (const [name, at] of ptrs) {
    const p = pos.get(at);
    if (!p) continue;
    const k = (stack[at] = (stack[at] ?? -1) + 1);
    svg.appendChild(s("g", { class: "st-ptr" + (hadPrev && String(prevPtr[name]) !== at ? " new" : "") },
      text(p.x + r + 4, p.y - r + 2 - k * 14, name, "st-ptr-label")));
  }

  const out = h("div", { class: "st-multi" }, svg);
  if (state.showArray && Array.isArray(state.level)) out.appendChild(renderStrip(state, prev, mark, ptrs, prevPtr, stackMax));
  const panel = renderPanel(state, ctx.i === 0 ? null : prev);
  if (panel) out.appendChild(panel);
  return out;
}

function renderStrip(state, prev, mark, ptrs, prevPtr, m) {
  const lv = state.level, g = stripLayout(lv.length), c = g.cell;
  const pad = 24, room = m * 12, top = 22 + room, pitch = c + 18 + room;
  const W = g.perRow * c + 2 * pad, H = top + g.rows * pitch + 4;
  const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, class: "st-svg st-strip", style: `max-width: ${W}px` });
  svg.appendChild(text(pad, 8, "backing array", "st-title"));
  for (const { i, row, col } of g.cells) {
    const x = pad + col * c, y = top + row * pitch;
    const v = lv[i], label = v == null ? "" : String(v);
    const pv = prev.level ? prev.level[i] : undefined;
    const isNew = !!prev.level && JSON.stringify(pv ?? null) !== JSON.stringify(v ?? null);
    svg.appendChild(s("g", { class: "st-cell" + (mark.has(String(i)) ? " mark" : "") + (v == null ? " out" : "") + (isNew ? " new" : "") },
      s("rect", { x: x + 1, y, width: c - 2, height: c - 4, rx: 5 }),
      text(x + c / 2, y + (c - 4) / 2, label, "", "middle")));
    svg.appendChild(text(x + c / 2, y + c + 6, String(i), "st-index", "middle"));
  }
  const stack = {};
  for (const [name, at] of ptrs) {
    const cell = g.cells[Number(at)];
    if (!cell) continue;
    const k = (stack[at] = (stack[at] ?? -1) + 1);
    svg.appendChild(s("g", { class: "st-ptr" + (prev.level && String(prevPtr[name]) !== at ? " new" : "") },
      text(pad + cell.col * c + c - 2, top + cell.row * pitch - 9 - k * 12, name, "st-ptr-label", "end")));
  }
  return svg;
}
