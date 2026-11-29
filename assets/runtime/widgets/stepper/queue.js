import { s, text, box } from "./svg.js";

export function renderQueue(state, prev = {}) {
  const W = 760, H = 300, colW = 150, gap = 24, top = 40;
  const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, class: "st-svg st-queue" });
  const cols = [
    ["stack", "Call stack", "bottom"], ["pending", "Web APIs / timers", "top"],
    ["micro", "Microtasks", "top"], ["macro", "Macrotasks", "top"],
  ];
  cols.forEach(([key, title, dir], i) => {
    const x = 16 + i * (colW + gap);
    svg.appendChild(text(x + colW / 2, 18, title, "st-title", "middle"));
    svg.appendChild(s("rect", { x, y: top, width: colW, height: H - top - 70, class: "st-col" }));
    const items = state[key] || [];
    const wasThere = new Set(prev[key] || []);
    items.forEach((label, j) => {
      const y = dir === "bottom" ? H - 70 - 34 * (j + 1) - 6 : top + 8 + 34 * j;
      svg.appendChild(box(x + 8, y, colW - 16, 28, label, wasThere.has(label) ? "" : "new"));
    });
  });
  svg.appendChild(text(16, H - 46, "Output:", "st-title"));
  const out = (state.output || []).join("  ");
  const prevOut = (prev.output || []).join("  ");
  svg.appendChild(text(84, H - 46, out, prevOut === out ? "st-out" : "st-out new"));
  return svg;
}
