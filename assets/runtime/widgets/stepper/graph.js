// Graph kind: pure layout (layoutGraph, clipToRim). DOM-free so node and vitest can import it.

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
