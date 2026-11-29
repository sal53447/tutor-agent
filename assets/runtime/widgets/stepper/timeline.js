import { s, text, box } from "./svg.js";

export function renderTimeline(state, prev = {}) {
  const lanes = state.lanes || [];
  const W = 760, laneH = 56, labelW = 110, itemW = 118, gap = 10;
  const H = 16 + lanes.length * laneH;
  const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, class: "st-svg st-timeline" });
  lanes.forEach((lane, i) => {
    const y = 8 + i * laneH;
    svg.appendChild(s("rect", { x: 0, y, width: W, height: laneH - 6, class: "st-lane" }));
    svg.appendChild(text(10, y + (laneH - 6) / 2, lane.name, "st-title"));
    const prevItems = new Map(((prev.lanes || [])[i]?.items || []).map(it => [it.label, it.state]));
    (lane.items || []).forEach((it, j) => {
      const x = labelW + j * (itemW + gap);
      const cls = (it.state || "idle") + (prevItems.get(it.label) === it.state ? "" : " new");
      svg.appendChild(box(x, y + 10, itemW, laneH - 26, it.label, cls));
    });
  });
  return svg;
}
