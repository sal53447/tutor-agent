# Frontend memory (tutor-agent)

## Facts
- [notes/katex-build-time.md](notes/katex-build-time.md): KaTeX at build time = CSS + fonts only, no browser JS.
- [notes/plot-library-comparison.md](notes/plot-library-comparison.md): plain SVG vs function-plot vs JSXGraph, sizes and theming.
- [notes/no-chrome-on-dev.md](notes/no-chrome-on-dev.md): smoke needs a CHROME path on the dev server.

## Reports
- [3-math-plot-blocks](reports/3-math-plot-blocks.md): Card #3 asked for KaTeX math and an interactive plot block (function-plot vs JSXGraph); found: build-time KaTeX via $…$/$$…$$ (3.5 KB CSS gzip, no JS) and a library-neutral plot spec drawn with plain SVG (0 KB) beat function-plot (66 KB) and JSXGraph (252 KB); npm run check is clean in the clone.
