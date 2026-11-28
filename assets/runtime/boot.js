// Lesson page entry point. A lesson file contains only <article class="lesson"> with blocks;
// this module wires the build-rendered frame (outline, bar, resume, pager) to progress, highlights
// code, and mounts a widget for every interactive block.

import { CURRICULUM, findLesson } from "/assets/manifest.js";
import { h, toast, applyTheme } from "./ui.js";
import { load, touchLesson, markRead } from "./progress.js";
import { fillNav } from "./portal.js";
import { mountLessonNav } from "./lesson-nav.js";

const WIDGETS = ["playground", "exercise", "stepper", "diagram", "plot", "recall"];
const STATIC_BLOCKS = ["concept", "bridge", "review"];
export const BLOCK_TYPES = [...STATIC_BLOCKS, ...WIDGETS];

applyTheme();

async function main() {
  const id = document.body.dataset.lesson;
  const fixture = "fixture" in document.body.dataset; // test page outside the manifest: no progress
  const lesson = fixture ? { id } : id ? findLesson(id) : null;
  const article = document.querySelector("article.lesson");
  if (!lesson || !article) { console.error("boot: body[data-lesson] does not match the manifest"); return; }
  // One column below 900px: the outline starts collapsed above the header.
  const outlineBox = document.querySelector(".lesson-outline details");
  if (outlineBox && window.matchMedia?.("(max-width: 899px)").matches) outlineBox.open = false;
  const data = (() => { try { return JSON.parse(document.getElementById("lesson-data")?.textContent || "null"); } catch { return null; } })();

  // --- Read tick in the generated header
  const tick = article.querySelector("header .read-tick input");
  if (tick && !fixture) {
    tick.checked = !!load().lessons[id]?.read;
    tick.addEventListener("change", () => { markRead(id, tick.checked); toast(tick.checked ? "Marked as read" : "Unmarked"); });
  }

  if (!fixture) {
    fillNav(load(), data || { lessons: {}, order: [], courses: {} });
    document.title = `${lesson.id}. ${lesson.title} · ${CURRICULUM.title}`;
  }

  // --- Prism
  const { default: Prism } = await import("/assets/vendor/prism.js");
  Prism.highlightAllUnder(article);

  // --- Blocks
  const blocks = [...article.querySelectorAll(":scope > section.block")];
  const counts = {};
  for (const b of blocks) counts[b.dataset.block] = (counts[b.dataset.block] || 0) + 1;
  if (!fixture) touchLesson(id, counts);
  const ctx = { lesson, Prism };
  for (const b of blocks) {
    const type = b.dataset.block;
    if (!WIDGETS.includes(type)) continue;
    const failed = (e) => {
      console.error(`widget ${type} failed on #${b.id}`, e);
      b.appendChild(h("p", { class: "widget-error" }, `${type}: ${e.message}`));
    };
    try {
      const mod = await import(`./widgets/${type}.js`);
      // async mounts (plot loads its renderer) report failures the same way, without holding up later blocks
      Promise.resolve(mod.mount(b, ctx)).catch(failed);
    } catch (e) { failed(e); }
  }

  // Section anchors on concept headings
  article.querySelectorAll("section.block > h2").forEach(h2 => {
    const sec = h2.parentElement;
    h2.appendChild(h("a", { class: "anchor", href: `#${sec.id}`, "aria-label": "link" }, "#"));
  });

  // --- Copy buttons on static code blocks (not editors)
  article.querySelectorAll("pre:not(.editor-hl):not(.st-code)").forEach(pre => {
    if (pre.closest(".editor")) return;
    const btn = h("button", { class: "copy-btn", type: "button" }, "Copy");
    btn.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(pre.querySelector("code")?.textContent ?? pre.textContent); btn.textContent = "Copied!"; }
      catch { btn.textContent = "Failed"; }
      setTimeout(() => (btn.textContent = "Copy"), 1200);
    });
    pre.appendChild(btn);
  });

  if (data?.outline) mountLessonNav(document, { lessonId: id, outline: data.outline, fixture });

  // --- "P of K exercises passed" once any exercise was attempted
  if (!fixture) {
    const showExercises = () => {
      const el = document.querySelector('[data-part="exercises"]');
      const ids = [...article.querySelectorAll('section.block[data-block="exercise"]')].map(b => b.id);
      if (!el || !ids.length) return;
      const p = load();
      if (!ids.some(b => p.blocks[b]?.attempts > 0)) return;
      el.textContent = `${ids.filter(b => p.blocks[b]?.passed).length} of ${ids.length} exercises passed`;
    };
    showExercises();
    document.addEventListener("progress:block", showExercises);
  }
}

main();
