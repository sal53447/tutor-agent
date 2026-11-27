// Plot block: a function/data chart from a library-neutral JSON spec, drawn by the vendored
// JSXGraph (loaded here by dynamic import, so only pages with a plot fetch it). Sliders and
// readouts are plain HTML under the board, so they don't depend on what draws it.
//
// <section class="block" data-block="plot" id="fx1-02">
//   <div class="tag">Explore</div>
//   <p class="caption">Move m and b until the MSE stops falling.</p>
//   <script type="application/json">{ "x": [0, 7], "y": [0, 9], "points": [...], "params": {...},
//     "fns": [{ "fn": "m * x + b" }], "residuals": true, "readouts": [{ "label": "MSE", "expr": "..." }] }</script>
// </section>
//
// DOM contract (smoke relies on it): .plot-board (contains JSXGraph's svg), .plot-params
// input[type=range] (aria-label = param name), .plot-readouts output (aria-live, formatReadout text),
// function graphs carry class plot-fn. Colours are var(--token) strings, so a live theme toggle
// restyles the board without a redraw. Plots record no progress.

import { h, blockJSON } from "../ui.js";
import { compilePlot, formatReadout } from "../plot-spec.js";

const NARROW = 420; // px: below this board width, ticks spread out so labels don't collide
const ticksFor = (width) => ({ minTicksDistance: width < NARROW ? 32 : 16 });

export async function mount(block) {
  const spec = blockJSON(block);
  if (!spec) throw new Error("plot: missing or bad JSON spec");
  const { names, fns, readouts } = compilePlot(spec);
  const vals = names.map((n) => spec.params[n].value);
  const points = spec.points ?? [];

  // --- HTML: board, sliders, readouts (after the caption)
  const caption = block.querySelector(":scope > .caption");
  let label = "Plot";
  if (caption) {
    const c = caption.cloneNode(true);
    c.querySelectorAll(".katex-html").forEach((el) => el.remove()); // keep the MathML text, drop the visual duplicate
    label = c.textContent.replace(/\s+/g, " ").trim() || label;
  }
  const board = h("div", { class: "plot-board", id: `${block.id}-board`, role: "img", "aria-label": label });
  const outs = readouts.map((r) => h("output", { "aria-live": "polite" }));
  const valueSpans = names.map(() => h("span", { class: "plot-value" }));
  const sliders = names.map((n, i) => {
    const p = spec.params[n];
    const input = h("input", { type: "range", min: p.min, max: p.max, step: p.step, value: p.value, "aria-label": n });
    input.value = String(p.value);
    input.addEventListener("input", () => {
      vals[i] = Number(input.value);
      update();
    });
    return h("label", { class: "plot-param" }, h("span", { class: "plot-name" }, n), input, valueSpans[i]);
  });
  const parts = [board];
  if (sliders.length) parts.push(h("div", { class: "plot-params" }, sliders));
  if (outs.length) parts.push(h("div", { class: "plot-readouts" },
    readouts.map((r, i) => h("span", { class: "plot-readout" }, h("span", { class: "plot-name" }, r.label), outs[i]))));
  const anchor = caption ?? block.querySelector(":scope > .tag");
  if (anchor) anchor.after(...parts);
  else block.prepend(...parts);

  // --- Board
  const { default: JXG } = await import("/assets/vendor/jsxgraph.js");
  const [x0, x1] = spec.x, [y0, y1] = spec.y;
  const padX = (x1 - x0) * 0.07, padY = (y1 - y0) * 0.08; // room for tick labels on the low side
  // drawZero only on y: the x axis's "0" would sit on the y axis line.
  const axisAttrs = (width, drawZero) => ({
    strokeColor: "var(--dim)", highlight: false, firstArrow: false, lastArrow: false,
    ticks: {
      ...ticksFor(width), insertTicks: true, minorTicks: 0, majorHeight: -1, drawZero,
      strokeColor: "var(--line)", strokeOpacity: 1, highlight: false,
      // empty default style: JSXGraph's inline Arial would beat the --mono rule in styles.css
      label: { fontSize: 11, strokeColor: "var(--dim)", highlight: false, cssDefaultStyle: "", highlightCssDefaultStyle: "" },
    },
  });
  const width0 = board.clientWidth;
  const brd = JXG.JSXGraph.initBoard(board.id, {
    boundingbox: [x0 - padX, y1, x1, y0 - padY],
    axis: true, showNavigation: false, showCopyright: false, showInfobox: false,
    pan: { enabled: false }, zoom: { enabled: false }, keepAspectRatio: false,
    defaultAxes: { x: axisAttrs(width0, false), y: axisAttrs(width0, true) },
  });

  const f0 = fns[0];
  if (spec.residuals && f0) {
    for (const [px, py] of points) {
      brd.create("segment", [[px, py], [() => px, () => f0(px, vals)]], {
        strokeColor: "var(--dim)", strokeWidth: 1.5, dash: 2, highlight: false,
        point1: { visible: false }, point2: { visible: false },
      });
    }
  }
  for (const f of fns) {
    brd.create("functiongraph", [(x) => f(x, vals), x0, x1], {
      strokeColor: "var(--acc)", strokeWidth: 2.5, highlight: false,
      cssClass: "plot-fn", highlightCssClass: "plot-fn",
    });
  }
  for (const [px, py] of points) {
    brd.create("point", [px, py], {
      fixed: true, name: "", withLabel: false, showInfobox: false, highlight: false,
      size: 3.5, face: "o", fillColor: "var(--org)", strokeColor: "var(--org)",
    });
  }

  // Tick density follows the board width (JSXGraph resizes the board with its container).
  let narrow = width0 < NARROW;
  new ResizeObserver(() => {
    const w = board.clientWidth;
    if ((w < NARROW) === narrow) return;
    narrow = w < NARROW;
    for (const ax of Object.values(brd.defaultAxes)) ax.defaultTicks.setAttribute(ticksFor(w));
    brd.fullUpdate();
  }).observe(board);

  function update() {
    names.forEach((n, i) => (valueSpans[i].textContent = formatReadout(vals[i])));
    readouts.forEach((r, i) => (outs[i].textContent = formatReadout(r.f(vals))));
    brd.update();
  }
  update();
}
