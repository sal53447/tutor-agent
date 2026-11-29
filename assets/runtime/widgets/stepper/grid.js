// Grid kind: pure layout (layoutGrid). DOM-free so node and vitest can import it.

const CELL = 42, HEAD = 28, PTR = 16, PAD = 8;

// Cell (r, c) has its top-left corner at (x(c), y(r)). Head bands sit left of / above the cells;
// a pointer band (rowPtr / colPtr) sits outside them: left of the row heads, above the column heads.
export function layoutGrid(state) {
  const cells = state && Array.isArray(state.cells) ? state.cells : [];
  const R = cells.length;
  const C = Array.isArray(cells[0]) ? cells[0].length : 0;
  const has = (v) => v !== undefined && v !== null;
  const headW = has(state && state.rowHeads) ? HEAD : 0;
  const headH = has(state && state.colHeads) ? HEAD : 0;
  const ptrW = state && state.rowPtr && Object.keys(state.rowPtr).length ? PTR : 0;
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
