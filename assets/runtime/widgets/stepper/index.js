// Stepper block: an animated step-through of a mechanism, driven by declarative JSON so authors
// write states, not animation code.
//
// <section class="block" data-block="stepper" id="1f-04" data-kind="queue">
//   <p>intro (kept)</p>
//   <script type="application/json">{
//     "code": "console.log(1);\nsetTimeout(...)",          // optional; shown with the active line highlighted
//     "steps": [ { "label": "short title", "note": "what just happened (HTML ok)", "line": 1, "state": { … } } ]
//   }</script>
// </section>
//
// State shapes by kind:
//   queue    { "stack": ["main()"], "micro": [], "macro": [], "pending": [], "output": [] }   — the event loop
//   chain    { "nodes": [{ "id": "a", "label": "obj", "fields": ["x: 1"] }], "edges": [["a","b","[[Prototype]]"]], "active": ["a"] }
//   timeline { "lanes": [{ "name": "Server", "items": [{ "label": "render RSC", "state": "active|done|idle" }] }] }
//   array    { "cells": [1, 3, 5], "pointers": { "lo": 0, "hi": 2 }, "window": [0, 2], "mark": [1], "vars": { "target": 5 } }
//   tree / graph / grid: carry-over states, see stepper-spec.js (graph structure is spec-level "graph")
//
// Pure render functions are exported for tests; mount() wires controls and keyboard.

import { h, blockJSON, esc, icon } from "../../ui.js";
import { recordBlock } from "../../progress.js";
import { renderQueue } from "./queue.js";
import { renderChain } from "./chain.js";
import { renderTimeline } from "./timeline.js";
import { renderArray } from "./array.js";
import { renderTree } from "./tree.js";
import { renderGraph } from "./graph.js";
import { renderGrid } from "./grid.js";
import { resolveSteps } from "../../stepper-spec.js";

export { renderQueue, renderChain, renderTimeline, renderArray, renderTree, renderGraph, renderGrid };

export const RENDERERS = { queue: renderQueue, chain: renderChain, timeline: renderTimeline, array: renderArray, tree: renderTree, graph: renderGraph, grid: renderGrid };

export function mount(block) {
  const spec = blockJSON(block);
  const kind = block.dataset.kind || "queue";
  const render = RENDERERS[kind];
  if (!spec || !render || !Array.isArray(spec.steps) || !spec.steps.length) {
    block.appendChild(h("p", { class: "widget-error" }, `stepper: missing or invalid spec (kind=${kind})`));
    return;
  }
  block.querySelector(':scope > script[type="application/json"]')?.remove();

  const steps = spec.steps;
  const states = resolveSteps(kind, spec);
  const ctx = { states, spec, i: 0, id: block.id };
  let i = 0, timer = null;
  const stage = h("div", { class: "st-stage" });
  const note = h("div", { class: "st-note" });
  const counter = h("span", { class: "st-counter" });
  const codeEl = spec.code ? h("pre", { class: "st-code" }, h("code", { class: "language-javascript" })) : null;
  if (codeEl) {
    const lines = spec.code.split("\n");
    codeEl.firstChild.innerHTML = lines.map((l, n) => `<span class="st-line" data-line="${n + 1}">${esc(l) || " "}</span>`).join("");
    if (globalThis.Prism) {
      // Highlight each line separately so the per-line spans survive.
      codeEl.querySelectorAll(".st-line").forEach(sp => { sp.innerHTML = Prism.highlight(sp.textContent, Prism.languages.javascript, "javascript") || " "; });
    }
  }

  const prevBtn = h("button", { class: "btn", type: "button", onClick: () => go(i - 1) }, icon("back"), "Back");
  const nextBtn = h("button", { class: "btn primary", type: "button", onClick: () => go(i + 1) }, "Next step", icon("next"));
  const playBtn = h("button", { class: "btn", type: "button", onClick: togglePlay }, icon("play"), "Play");
  const restart = h("button", { class: "btn icon-only", type: "button", "aria-label": "Restart", title: "Restart", onClick: () => go(0) }, icon("restart"));
  const controls = h("div", { class: "st-controls" }, prevBtn, nextBtn, playBtn, restart, counter);
  const el = h("div", { class: "st", tabindex: "0" }, controls, codeEl, stage, note);
  el.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); go(i + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(i - 1); }
  });
  block.appendChild(el);

  function go(n) {
    if (n < 0 || n >= steps.length) { if (n >= steps.length) stopPlay(); return; }
    i = n;
    ctx.i = i;
    const step = steps[i];
    stage.replaceChildren(render(states[i], states[i - 1] || {}, ctx));
    note.innerHTML = `<strong>${esc(step.label || `Step ${i + 1}`)}</strong>${step.note ? " — " + step.note : ""}`;
    counter.textContent = `step ${i + 1} of ${steps.length}`;
    prevBtn.disabled = i === 0;
    nextBtn.disabled = i === steps.length - 1;
    codeEl?.querySelectorAll(".st-line").forEach(sp => sp.classList.toggle("active", Number(sp.dataset.line) === step.line));
    if (i === steps.length - 1) { recordBlock(block.id, true); block.classList.add("done"); stopPlay(); }
  }
  function togglePlay() { timer ? stopPlay() : startPlay(); }
  function startPlay() { if (i >= steps.length - 1) i = -1; playBtn.replaceChildren(icon("pause"), "Pause"); timer = setInterval(() => go(i + 1), 1400); go(i + 1); }
  function stopPlay() { clearInterval(timer); timer = null; playBtn.replaceChildren(icon("play"), "Play"); }
  go(0);
}
