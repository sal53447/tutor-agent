summary: A level-order tree stepper stays legible at 390 px up to 15 nodes (value text ~10 px). A backing-array strip of 15 cells shrinks it to ~8 px, and 31 nodes to ~7 px. Laying out all steps' nodes together keeps BST inserts from shifting the tree.

- Measured on card #18 (2026-11-28) with Playwright Chromium 1255 in a 358 px box: the PoC renderTree with colW 50, node radius 19 and font 14 px in a viewBox scaled down to fit.
- Value font by full-tree size: 7 nodes 14 px · 15 nodes 10 px (~8 px with the array strip) · 31 nodes ~7 px.
- The strip (40 px per cell) becomes the widest part past ~9 cells. Draw it as its own row instead of letting it set the SVG width.
- Node form: in-order columns over the union of all steps. Fall back to a per-step layout when the union isn't a tree (a rotation).
