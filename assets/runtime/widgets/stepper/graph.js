// Graph kind: pure layout (layoutGraph, clipToRim) and the SVG renderer on top of it.
// No import touches the DOM at load, so node and vitest can import the layout.
import { h } from "../../ui.js";
import { s, text } from "./svg.js";
import { renderPanel } from "./panel.js";
import { edgeKey } from "../../stepper-spec.js";

const PAD = 36, DX = 80, DY = 76, W = 2 * PAD + 4 * DX, H = 2 * PAD + 3 * DY, R = 110;

// Author x/y on the coarse grid, else a circle (first node on top, clockwise in list order).
export function layoutGraph(graph) {
  const nodes = graph.nodes || [];
  const pos = {};
  const placed = nodes.length > 0 && nodes.every((n) => n.x !== undefined && n.y !== undefined);
  nodes.forEach((n, i) => {
    const id = String(n.id);
    if (placed) pos[id] = { x: PAD + n.x * DX, y: PAD + n.y * DY };
    else {
      const a = (2 * Math.PI * i) / nodes.length;
      pos[id] = { x: W / 2 + R * Math.sin(a), y: H / 2 - R * Math.cos(a) };
    }
  });
  const has = new Set((graph.edges || []).map(([u, v]) => `${u}-${v}`));
  const edges = (graph.edges || []).map(([u, v, w]) => ({
    key: `${u}-${v}`, from: String(u), to: String(v), w,
    curved: !!graph.directed && has.has(`${v}-${u}`),
  }));
  return { pos, W, H, edges };
}

// Segment p→q shortened by r at both ends.
export function clipToRim(p, q, r) {
  const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1;
  const ux = dx / d, uy = dy / d;
  return { x1: p.x + ux * r, y1: p.y + uy * r, x2: q.x - ux * r, y2: q.y - uy * r };
}

// ---- renderer ----

const NODE_R = 19, ARROW = 8, BEND = 18;
const ALIAS = { white: "idle", grey: "frontier", black: "done" };
const EDGE_STATES = ["tree", "relaxed", "rejected", "chosen", "back"];
let anon = 0; // marker ids for a render without a block id (tests)

const listOf = (v) => new Set((Array.isArray(v) ? v : v == null ? [] : [v]).map(String));

// Canonical "u-v" → state; "v-u" on an undirected graph names the same edge.
function edgeStates(graph, edges) {
  const out = {};
  for (const [k, v] of Object.entries(edges || {})) {
    const c = edgeKey(graph, k);
    if (c) out[c] = v;
  }
  return out;
}

const nodeSig = (n) => JSON.stringify([n?.state ?? null, n?.badge ?? null]);

// Graph SVG (fixed layout from spec.graph) + side panel below.
export function renderGraph(state, prev = {}, ctx = {}) {
  const graph = (ctx.spec && ctx.spec.graph) || { nodes: [], edges: [] };
  const L = layoutGraph(graph);
  const r = NODE_R;
  const uid = String(ctx.id || `g${++anon}`).replace(/[^\w-]/g, "_");
  // Crop the viewBox to the rows in use (the same on every step): a graph on rows 0-2 has no empty band.
  const ys = Object.values(L.pos).map((p) => p.y);
  const pad = 36, y0 = ys.length ? Math.max(0, Math.min(...ys) - pad) : 0;
  const vh = ys.length ? Math.min(L.H, Math.max(...ys) + pad) - y0 : L.H;
  const svg = s("svg", { viewBox: `0 ${y0} ${L.W} ${vh}`, class: "st-svg st-graph", style: `max-width: ${L.W}px` });
  const es = edgeStates(graph, state.edges);
  const nodes = state.nodes || {}, prevNodes = prev.nodes;
  const mark = listOf(state.mark), active = listOf(state.active);

  if (graph.directed) {
    // One arrowhead per edge state, so its fill follows the edge colour (marker ids unique per block).
    svg.appendChild(s("defs", {}, ...["idle", ...EDGE_STATES].map((st) =>
      s("marker", { id: `arrow-${uid}-${st}`, class: `st-garrow ${st}`, viewBox: `0 0 ${ARROW} 8`, refX: 0, refY: 4,
        markerWidth: ARROW, markerHeight: 8, markerUnits: "userSpaceOnUse", orient: "auto" },
        s("path", { d: `M0,0 L${ARROW},4 L0,8 z` })))));
  }

  const weights = [];
  for (const e of L.edges) {
    const p = L.pos[e.from], q = L.pos[e.to];
    if (!p || !q) continue;
    const st = EDGE_STATES.includes(es[e.key]) ? es[e.key] : "idle";
    const tail = graph.directed ? r + ARROW : r; // the arrowhead fills the gap up to the rim
    let d, mid;
    if (e.curved) {
      // Quadratic bend to the left of travel; the pair u→v / v→u bends apart.
      const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy) || 1;
      const nx = dy / len, ny = -dx / len;
      const c = { x: (p.x + q.x) / 2 + nx * 2 * BEND, y: (p.y + q.y) / 2 + ny * 2 * BEND };
      const a = clipToRim(p, c, r), b = clipToRim(c, q, tail);
      d = `M${a.x1},${a.y1} Q${c.x},${c.y} ${b.x2},${b.y2}`;
      mid = { x: (p.x + q.x) / 2 + nx * BEND, y: (p.y + q.y) / 2 + ny * BEND };
    } else {
      const a = clipToRim(p, q, r), b = clipToRim(p, q, tail);
      d = `M${a.x1},${a.y1} L${b.x2},${b.y2}`;
      mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    }
    svg.appendChild(s("path", { d, class: `st-gedge ${st}`, "data-edge": e.key,
      "marker-end": graph.directed ? `url(#arrow-${uid}-${st})` : null }));
    if (graph.weighted && e.w !== undefined) weights.push({ mid, w: String(e.w), st });
  }
  // Weights after all edges, so no edge crosses a chip.
  for (const { mid, w, st } of weights) {
    const cw = 8 + 7.5 * w.length;
    svg.appendChild(s("g", { class: `st-weight ${st}` },
      s("rect", { x: mid.x - cw / 2, y: mid.y - 9, width: cw, height: 18, rx: 4 }),
      text(mid.x, mid.y, w, "", "middle")));
  }

  for (const n of graph.nodes || []) {
    const id = String(n.id), p = L.pos[id];
    const ns = nodes[id] || {};
    const raw = ns.state || "idle";
    const st = ALIAS[raw] || raw;
    const isNew = !!prevNodes && nodeSig(prevNodes[id]) !== nodeSig(ns);
    const cls = `st-gnode ${st}` + (mark.has(id) ? " mark" : "") + (active.has(id) ? " active" : "") + (isNew ? " new" : "");
    svg.appendChild(s("g", { class: cls, "data-state": raw, "data-node": id },
      mark.has(id) ? s("circle", { cx: p.x, cy: p.y, r: r + 7, class: "st-mring" }) : null,
      st === "done" ? s("circle", { cx: p.x, cy: p.y, r: r + 3.5, class: "st-ring" }) : null,
      s("circle", { cx: p.x, cy: p.y, r, class: "st-gbody" }),
      text(p.x, p.y, n.label == null ? id : String(n.label), "", "middle")));
    if (ns.badge != null && ns.badge !== "") svg.appendChild(text(p.x + r - 2, p.y - r - 4, String(ns.badge), "st-badge", "start"));
  }

  const out = h("div", { class: "st-multi" }, svg);
  const panel = renderPanel(state, ctx.i === 0 ? null : prev);
  if (panel) out.appendChild(panel);
  return out;
}
