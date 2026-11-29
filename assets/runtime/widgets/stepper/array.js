import { s, text } from "./svg.js";

export function renderArray(state, prev = {}) {
  const cells = state.cells || [];
  // A pointer may sit one past the end (an exclusive `hi`, an insertion point): draw a ghost slot there.
  const pastEnd = Object.values(state.pointers || {}).some(i => i === cells.length);
  const n = Math.max(cells.length + (pastEnd ? 1 : 0), 1);
  // Width follows the cell count (plus a spare slot, so a ghost cell doesn't resize the drawing between steps);
  // max-width keeps it at natural size, so short arrays stay legible on a phone.
  const varsChars = Object.entries(state.vars || {}).reduce((t, [k, v]) => t + k.length + String(JSON.stringify(v)).length + 7, 0);
  const W = Math.min(760, Math.max(360, (cells.length + 1) * 56 + 32, varsChars * 8 + 32)), cellW = Math.min(56, Math.floor((W - 32) / n)), cellH = 40;
  const x0 = Math.round((W - cellW * n) / 2);
  const ptrs = Object.entries(state.pointers || {}).filter(([, i]) => Number.isInteger(i));
  // Pointers on the same index stack upwards so "lo" and "mid" can share a cell.
  const stackAt = {};
  const ptrRows = ptrs.map(([name, i]) => [name, i, (stackAt[i] = (stackAt[i] ?? -1) + 1)]);
  const ptrH = 18 * Math.max(1, ...ptrRows.map(([, , k]) => k + 1)) + 14;
  const top = 8 + ptrH;
  const vars = Object.entries(state.vars || {});
  const H = top + cellH + 26 + (vars.length ? 30 : 0);
  const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, class: "st-svg st-array", style: `max-width: ${W}px` });
  const [wlo, whi] = Array.isArray(state.window) ? state.window : [0, cells.length - 1];
  const mark = new Set(state.mark || []);
  const prevPtr = prev.pointers || {};
  cells.forEach((v, i) => {
    const x = x0 + i * cellW;
    const changed = prev.cells && JSON.stringify(prev.cells[i]) !== JSON.stringify(v);
    const cls = "st-cell" + (i < wlo || i > whi ? " out" : "") + (mark.has(i) ? " mark" : "") + (changed ? " new" : "");
    svg.appendChild(s("g", { class: cls },
      s("rect", { x: x + 2, y: top, width: cellW - 4, height: cellH, rx: 5 }),
      text(x + cellW / 2, top + cellH / 2, String(v), "", "middle")));
    svg.appendChild(text(x + cellW / 2, top + cellH + 14, String(i), "st-index", "middle"));
  });
  if (pastEnd) {
    const x = x0 + cells.length * cellW;
    svg.appendChild(s("rect", { x: x + 2, y: top, width: cellW - 4, height: cellH, rx: 5, class: "st-ghost" }));
    svg.appendChild(text(x + cellW / 2, top + cellH + 14, String(cells.length), "st-index", "middle"));
  }
  ptrRows.forEach(([name, i, k]) => {
    const cx = x0 + i * cellW + cellW / 2, y = top - 8 - k * 18;
    const moved = prevPtr[name] !== i;
    svg.appendChild(s("g", { class: "st-ptr" + (moved ? " new" : "") },
      text(cx, y - 6, name, "st-ptr-label", "middle"),
      s("path", { d: `M${cx},${y} L${cx},${top - 2}`, class: "st-edge" })));
  });
  if (vars.length) {
    const line = vars.map(([k, v]) => `${k} = ${typeof v === "string" ? v : JSON.stringify(v)}`).join("    ");
    const prevLine = Object.entries(prev.vars || {}).map(([k, v]) => `${k} = ${typeof v === "string" ? v : JSON.stringify(v)}`).join("    ");
    svg.appendChild(text(16, H - 14, line, prevLine === line ? "st-out" : "st-out new"));
  }
  return svg;
}
