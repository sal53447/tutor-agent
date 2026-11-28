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

const NARROW = 420; // px: below this board width, ticks spread out further so labels don't collide

/** Smallest 1/2/5·10^i ≥ raw. */
function niceStep(raw) {
  const p = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map((m) => m * p).find((v) => v >= raw * (1 - 1e-9));
}

/**
 * Major tick spacing per axis, in user units: at most ~10 ticks per axis, and at least a label's
 * width (x) or height (y) plus a gap between ticks. JSXGraph's own insertTicks can leave ticks
 * closer than its minTicksDistance (its 1/2/5 rounding never rounds up to the next decade), so the
 * widget computes the spacing itself.
 */
function tickSteps(width, height, [x0, x1], [y0, y1], padX, padY) {
  const narrow = width < NARROW;
  const chars = Math.max(String(Math.round(Math.abs(x0))).length, String(Math.round(Math.abs(x1))).length);
  const minX = chars * 7 + (narrow ? 20 : 14), minY = narrow ? 24 : 18; // px
  const spanX = x1 - x0 + padX, spanY = y1 - y0 + padY;
  return {
    x: niceStep(Math.max((minX * spanX) / width, spanX / 10)),
    y: niceStep(Math.max((minY * spanY) / height, spanY / 10)),
  };
}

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
    c.querySelectorAll(".katex-html, annotation").forEach((el) => el.remove()); // keep the MathML text, drop the visual duplicate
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
  const anchor = caption ?? block.querySelector(":scope > .block-label");
  if (anchor) anchor.after(...parts);
  else block.prepend(...parts);

  // --- Board
  const { default: JXG } = await import("/assets/vendor/jsxgraph.js");
  const [x0, x1] = spec.x, [y0, y1] = spec.y;
  const padX = (x1 - x0) * 0.07, padY = (y1 - y0) * 0.08; // room for tick labels on the low side
  // Axes cross at the origin clamped into the ranges, so a range that leaves out 0 keeps its axis
  // lines and tick labels (at the low edge, inside the padding).
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const ax = clamp(0, x0, x1), ay = clamp(0, y0, y1);
  const LABEL = {
    x: { anchorX: "middle", anchorY: "top", offset: [0, -3] },
    y: { anchorX: "right", anchorY: "middle", offset: [-6, 0] },
  };
  const axisAttrs = (step, dir) => ({
    name: "", withLabel: false, fixed: true,
    strokeColor: "var(--dim)", highlight: false, firstArrow: false, lastArrow: false,
    ticks: {
      ticksDistance: step, insertTicks: false, minorTicks: 0, majorHeight: -1, drawZero: true,
      strokeColor: "var(--line)", strokeOpacity: 1, highlight: false,
      // empty default style: JSXGraph's inline Arial would beat the --mono rule in styles.css
      label: {
        ...LABEL[dir], fontSize: 11, strokeColor: "var(--dim)", highlight: false,
        cssDefaultStyle: "", highlightCssDefaultStyle: "",
        cssClass: `JXGtext plot-tick-${dir}`, highlightCssClass: `JXGtext plot-tick-${dir}`,
      },
    },
  });
  const stepsFor = () => tickSteps(board.clientWidth || 640, board.clientHeight || 400, spec.x, spec.y, padX, padY);
  let steps = stepsFor();
  const brd = JXG.JSXGraph.initBoard(board.id, {
    boundingbox: [x0 - padX, y1, x1, y0 - padY],
    axis: false, showNavigation: false, showCopyright: false, showInfobox: false,
    pan: { enabled: false }, zoom: { enabled: false }, keepAspectRatio: false,
  });
  // An axis's tick labels count from the origin's projection onto it, so they read as real coordinates.
  const axes = [
    brd.create("axis", [[ax, ay], [ax + 1, ay]], axisAttrs(steps.x, "x")),
    brd.create("axis", [[ax, ay], [ax, ay + 1]], axisAttrs(steps.y, "y")),
  ];
  // The x label where the axes cross would sit on the y axis line; the y axis labels that corner.
  const xt = axes[0].defaultTicks, xLabel = xt.generateLabelText.bind(xt), eps = (x1 - x0) * 1e-9;
  xt.generateLabelText = (tick, zero, value) => (Math.abs(tick.usrCoords[1] - ax) <= eps ? "" : xLabel(tick, zero, value));
  brd.fullUpdate();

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

  // Tick spacing follows the board size (JSXGraph resizes the board with its container).
  new ResizeObserver(() => {
    const next = stepsFor();
    if (next.x === steps.x && next.y === steps.y) return;
    steps = next;
    axes[0].defaultTicks.setAttribute({ ticksDistance: steps.x });
    axes[1].defaultTicks.setAttribute({ ticksDistance: steps.y });
    brd.fullUpdate();
  }).observe(board);

  function update() {
    names.forEach((n, i) => (valueSpans[i].textContent = formatReadout(vals[i])));
    readouts.forEach((r, i) => (outs[i].textContent = formatReadout(r.f(vals))));
    brd.update();
  }
  update();
}
