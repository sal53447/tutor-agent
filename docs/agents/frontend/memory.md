# Frontend memory (tutor-agent)

## Facts
- [notes/katex-build-time.md](notes/katex-build-time.md): KaTeX at build time = CSS + fonts only, no browser JS.
- [notes/plot-library-comparison.md](notes/plot-library-comparison.md): plain SVG vs function-plot vs JSXGraph, sizes and theming.
- [notes/no-chrome-on-dev.md](notes/no-chrome-on-dev.md): smoke needs a CHROME path on the dev server.
- [notes/tree-layout-phone-limits.md](notes/tree-layout-phone-limits.md): tree stepper ≤ 15 nodes at 390 px; array strip must be its own row; union layout keeps BST inserts stable.

## Reports
- [3-math-plot-blocks](reports/3-math-plot-blocks.md): Card #3 asked for KaTeX math and an interactive plot block (function-plot vs JSXGraph); found: build-time KaTeX via $…$/$$…$$ (3.5 KB CSS gzip, no JS) and a library-neutral plot spec drawn with plain SVG (0 KB) beat function-plot (66 KB) and JSXGraph (252 KB); npm run check is clean in the clone.
- [18-tree-stepper-kinds](reports/18-tree-stepper-kinds.md): Card #18 asked for the site-builder side of tree/graph/grid stepper kinds. Answer: hand-rolled SVG with no library. Tree and grid compute their layout; graph uses author x/y on a coarse grid. The tree PoC (heap sift-up, BST, trie) is 1.8 KB gzip, 0.3–0.5 ms per step, npm run check clean. Estimate: tree + base ~1 session, graph ~0.75, grid ~0.5.
