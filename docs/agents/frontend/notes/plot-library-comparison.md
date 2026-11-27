summary: For a slider-driven 2D plot, plain SVG (0 KB, 1 ms mount) beat function-plot (66 KB gzip) and JSXGraph (252 KB gzip); all three take var(--token) colours and follow a live theme toggle.

- Measured on card #3 (Chromium 159 headless, regression line + residuals + MSE). Plotly: 1,387 KB gzip.
- Mount: SVG 1.2 ms, function-plot 22–48 ms, JSXGraph 80–112 ms. Update per tick: 0.1–0.5 / ~2 / ~1.5 ms.
- function-plot: d3 default styles need ~8 CSS overrides for dark; fixed px width; scatter r=1 by default.
- JSXGraph: default axes sit on the bounding-box edge, so tick labels are hidden unless you pad the box ~7%; its text has a 100 ms colour transition (wait before reading computed colours).
- SVG presentation attributes set to `var(--x)` resolve and update live in Chrome.
- Keeping sliders/readouts as HTML outside the chart makes the author spec library-neutral.
