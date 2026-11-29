// Grid kind: pure layout (layoutGrid) and the SVG renderer on top of it.
// No import touches the DOM at load, so node and vitest can import the layout.
import { h } from "../../ui.js";
import { s, text } from "./svg.js";
import { renderPanel } from "./panel.js";

const CELL = 42, HEAD = 28, PTR = 16, PAD = 8;

// Cell (r, c) has its top-left corner at (x(c), y(r)). Head bands sit left of / above the cells;
// a pointer band (rowPtr / colPtr) sits outside them: left of the row heads, above the column heads.
// Longest label a pointer field shows (names sharing an index are joined with ","), in characters.
function ptrChars(ptrs) {
  if (!ptrs || typeof ptrs !== "object") return 0;
  const by = new Map();
  for (const [name, i] of Object.entries(ptrs)) by.set(i, [...(by.get(i) || []), name]);
  let n = 0;
  for (const names of by.values()) n = Math.max(n, names.join(",").length);
  return n;
}

export function layoutGrid(state) {
  const cells = state && Array.isArray(state.cells) ? state.cells : [];
  const R = cells.length;
  const C = Array.isArray(cells[0]) ? cells[0].length : 0;
  const has = (v) => v !== undefined && v !== null;
  const headW = has(state && state.rowHeads) ? HEAD : 0;
  const headH = has(state && state.colHeads) ? HEAD : 0;
  // The row-pointer band grows with the longest joined label (mono 12 px ≈ 7.2 px per char + the tip).
  const rowChars = ptrChars(state && state.rowPtr);
  const ptrW = rowChars ? Math.max(PTR, Math.ceil(rowChars * 7.2) + 8) : 0;
  const ptrH = state && state.colPtr && Object.keys(state.colPtr).length ? PTR : 0;
  const left = PAD + ptrW + headW, top = PAD + ptrH + headH;
  return {
    cell: CELL, headW, headH,
    W: ptrW + headW + C * CELL + 2 * PAD,
    H: ptrH + headH + R * CELL + 2 * PAD,
    x: (c) => left + c * CELL,
    y: (r) => top + r * CELL,
  };
}

// ---- renderer ----

const INSET = 2, ARROW = 7;
let anon = 0; // pattern/marker ids for a render without a block id (tests)
const sizes = new WeakMap(); // ctx.states → the state the layout is sized from

const pairs = (v) => (Array.isArray(v) ? v : []).filter((p) => Array.isArray(p) && p.length === 2);
const keySet = (v) => new Set(pairs(v).map(([r, c]) => `${r},${c}`));
const nonEmpty = (o) => !!o && typeof o === "object" && Object.keys(o).length > 0;

// One size for every step: the largest cells and any head or pointer band that appears in some step.
function sizingState(state, states) {
  if (!Array.isArray(states) || !states.length) return state;
  let hit = sizes.get(states);
  if (hit) return hit;
  let R = 0, C = 0, rowHeads = false, colHeads = false, rowChars = 0, colPtr = false;
  for (const st of states) {
    const cells = st && Array.isArray(st.cells) ? st.cells : [];
    R = Math.max(R, cells.length);
    C = Math.max(C, Array.isArray(cells[0]) ? cells[0].length : 0);
    rowHeads ||= st?.rowHeads != null; colHeads ||= st?.colHeads != null;
    rowChars = Math.max(rowChars, ptrChars(st?.rowPtr)); colPtr ||= nonEmpty(st?.colPtr);
  }
  hit = {
    cells: Array.from({ length: R }, () => Array(C).fill("")),
    rowHeads: rowHeads ? [] : undefined, colHeads: colHeads ? [] : undefined,
    rowPtr: rowChars ? { ["x".repeat(rowChars)]: 0 } : undefined, colPtr: colPtr ? { p: 0 } : undefined,
  };
  sizes.set(states, hit);
  return hit;
}

const show = (v) => (v == null ? "" : String(v));

// Grid SVG (cells, heads, pointers, deps arrows, path line) + side panel below.
export function renderGrid(state, prev = {}, ctx = {}) {
  const L = layoutGrid(sizingState(state, ctx.states));
  const uid = String(ctx.id || `gr${++anon}`).replace(/[^\w-]/g, "_");
  const cell = L.cell, half = cell / 2;
  const svg = s("svg", { viewBox: `0 0 ${L.W} ${L.H}`, class: "st-svg st-grid", style: `max-width: ${L.W}px` });
  svg.appendChild(s("defs", {},
    s("pattern", { id: `hatch-${uid}`, class: "st-hatch", width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" },
      s("line", { x1: 3, y1: 0, x2: 3, y2: 6 })),
    s("marker", { id: `dep-${uid}`, class: "st-darrow", viewBox: `0 0 ${ARROW} 7`, refX: 0, refY: 3.5,
      markerWidth: ARROW, markerHeight: 7, markerUnits: "userSpaceOnUse", orient: "auto" },
      s("path", { d: `M0,0 L${ARROW},3.5 L0,7 z` }))));

  const cells = Array.isArray(state.cells) ? state.cells : [];
  const prevCells = Array.isArray(prev.cells) ? prev.cells : null;
  const visited = keySet(state.visited), mark = keySet(state.mark), deps = keySet(state.deps);
  const onPath = keySet(state.path);
  const active = Array.isArray(state.active) ? `${state.active[0]},${state.active[1]}` : null;
  const style = state.style && typeof state.style === "object" ? state.style : {};
  const cx = (c) => L.x(c) + half, cy = (r) => L.y(r) + half;

  // Heads
  (Array.isArray(state.rowHeads) ? state.rowHeads : []).forEach((v, r) =>
    svg.appendChild(text(L.x(0) - L.headW / 2, cy(r), show(v), "st-head", "middle")));
  (Array.isArray(state.colHeads) ? state.colHeads : []).forEach((v, c) =>
    svg.appendChild(text(cx(c), L.y(0) - L.headH / 2, show(v), "st-head", "middle")));

  // Cells: the tile (with a hatch overlay when marked); labels come later, above the path line.
  const labels = [];
  cells.forEach((row, r) => (Array.isArray(row) ? row : []).forEach((v, c) => {
    const k = `${r},${c}`;
    const st = (visited.has(k) ? " visited" : "") + (mark.has(k) ? " mark" : "") + (deps.has(k) ? " dep" : "")
      + (k === active ? " active" : "") + (style[k] === "pruned" || style[k] === "ghost" ? ` ${style[k]}` : "");
    const isNew = !!prevCells && show(prevCells[r]?.[c]) !== show(v);
    const x = L.x(c) + INSET, y = L.y(r) + INSET, w = cell - 2 * INSET;
    svg.appendChild(s("g", { class: "st-gcell" + st + (isNew ? " new" : ""), "data-cell": k },
      s("rect", { x, y, width: w, height: w, rx: 4 }),
      mark.has(k) ? s("rect", { x, y, width: w, height: w, rx: 4, class: "st-hatched", style: `fill: url(#hatch-${uid})` }) : null));
    if (show(v) !== "") labels.push(text(cx(c), cy(r), show(v), "st-gval" + st + (onPath.has(k) ? " onpath" : ""), "middle"));
  }));

  // Path through cell centres.
  const path = pairs(state.path);
  if (path.length) {
    svg.appendChild(s("polyline", { class: "st-path", points: path.map(([r, c]) => `${cx(c)},${cy(r)}`).join(" ") }));
  }

  // deps: short arrows from each dep cell (just past its label) to the active cell's edge.
  if (Array.isArray(state.active)) {
    const [ar, ac] = state.active;
    const q = { x: cx(ac), y: cy(ar) };
    for (const [r, c] of pairs(state.deps)) {
      const p = { x: cx(c), y: cy(r) };
      const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
      if (!d) continue;
      const ux = dx / d, uy = dy / d;
      const edge = (half - INSET) / Math.max(Math.abs(ux), Math.abs(uy)); // centre → square edge along u
      const a = 9, b = d - edge - ARROW; // start just past the dep's label; the tip ends on the active edge
      if (b <= a) continue;
      svg.appendChild(s("path", { class: "st-dep", "marker-end": `url(#dep-${uid})`,
        d: `M${p.x + ux * a},${p.y + uy * a} L${p.x + ux * b},${p.y + uy * b}` }));
    }
  }

  for (const t of labels) svg.appendChild(t);

  // Pointers: names on the bands outside the heads; several on one index share a label.
  const ptrs = (field) => {
    const by = new Map();
    for (const [name, i] of Object.entries(state[field] && typeof state[field] === "object" ? state[field] : {})) {
      if (Number.isInteger(i)) by.set(i, [...(by.get(i) || []), name]);
    }
    return by;
  };
  const first = ctx.i === 0; // step 0 has no previous step: nothing pops
  const moved = (field, names, i) => !first && names.some((n) => (prev[field] || {})[n] !== i);
  for (const [i, names] of ptrs("rowPtr")) {
    const x = L.x(0) - L.headW - 8, y = cy(i);
    svg.appendChild(s("g", { class: "st-ptr st-gptr" + (moved("rowPtr", names, i) ? " new" : ""), "data-ptr": names.join(",") },
      text(x - 1, y, names.join(","), "st-ptr-label", "end"),
      s("path", { d: `M${x + 1},${y - 4} L${x + 6},${y} L${x + 1},${y + 4} z`, class: "st-ptr-tip" })));
  }
  for (const [i, names] of ptrs("colPtr")) {
    const x = cx(i), y = L.y(0) - L.headH - 8;
    svg.appendChild(s("g", { class: "st-ptr st-gptr" + (moved("colPtr", names, i) ? " new" : ""), "data-ptr": names.join(",") },
      text(x - 3, y, names.join(","), "st-ptr-label", "end"),
      s("path", { d: `M${x - 1},${y - 4} L${x + 5},${y - 4} L${x + 2},${y + 2} z`, class: "st-ptr-tip" })));
  }

  const out = h("div", { class: "st-multi" }, svg);
  const panel = renderPanel(state, first ? null : prev);
  if (panel) out.appendChild(panel);
  return out;
}
