import { s, text } from "./svg.js";

export function renderChain(state, prev = {}) {
  const nodes = state.nodes || [], edges = state.edges || [];
  const active = new Set(state.active || []);
  const W = 760, nodeW = 220, lineH = 20;
  let y = 16;
  const pos = {};
  const svg = s("svg", { viewBox: `0 0 ${W} 10`, class: "st-svg st-chain" });
  const defs = s("defs", {}, s("marker", { id: "arrow", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 8, markerHeight: 8, orient: "auto-start-reverse" },
    s("path", { d: "M0,0 L10,5 L0,10 z", class: "st-arrow" })));
  svg.appendChild(defs);
  const prevIds = new Set((prev.nodes || []).map(n => n.id));
  // Lay nodes out in columns of at most 4, top-to-bottom then next column.
  const perCol = Math.max(1, Math.ceil(nodes.length / Math.ceil(nodes.length / 4 || 1)));
  const colX = (c) => 16 + c * (nodeW + 60);
  let maxY = 0;
  nodes.forEach((n, i) => {
    const col = Math.floor(i / perCol), row = i % perCol;
    const fields = n.fields || [];
    const hh = 30 + fields.length * lineH;
    if (row === 0) y = 16;
    const x = colX(col);
    pos[n.id] = { x, y, w: nodeW, h: hh };
    const g = s("g", { class: "st-node" + (active.has(n.id) ? " active" : "") + (prevIds.has(n.id) ? "" : " new") });
    g.appendChild(s("rect", { x, y, width: nodeW, height: hh, rx: 6 }));
    g.appendChild(text(x + 10, y + 15, n.label, "st-label"));
    fields.forEach((f, j) => g.appendChild(text(x + 14, y + 30 + j * lineH + 6, f, "st-field")));
    svg.appendChild(g);
    y += hh + 36;
    maxY = Math.max(maxY, y);
  });
  edges.forEach(([from, to, label]) => {
    const a = pos[from], b = pos[to];
    if (!a || !b) return;
    let d, lx, ly;
    if (a.x === b.x) { // vertical
      const down = b.y > a.y;
      const x = a.x + a.w / 2;
      const y1 = down ? a.y + a.h : a.y, y2 = down ? b.y : b.y + b.h;
      d = `M${x},${y1} L${x},${y2}`; lx = x + 8; ly = (y1 + y2) / 2;
    } else {
      const x1 = a.x + a.w, y1 = a.y + a.h / 2, x2 = b.x, y2 = b.y + b.h / 2;
      d = `M${x1},${y1} C${x1 + 30},${y1} ${x2 - 30},${y2} ${x2},${y2}`; lx = (x1 + x2) / 2; ly = (y1 + y2) / 2 - 8;
    }
    svg.appendChild(s("path", { d, class: "st-edge", "marker-end": "url(#arrow)" }));
    if (label) svg.appendChild(text(lx, ly, label, "st-edge-label", a.x === b.x ? "start" : "middle"));
  });
  svg.setAttribute("viewBox", `0 0 ${W} ${Math.max(maxY, 60)}`);
  return svg;
}
