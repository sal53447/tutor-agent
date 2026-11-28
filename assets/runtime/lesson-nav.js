// Lesson page navigation: current block, outline marks, resume offer, block keys.
// The pure helpers are tested in node; mountLessonNav wires them to the generated page markup.

import { load, setPosition } from "./progress.js";

const TYPING = "input, textarea, select, [contenteditable], .editor, .st, .recall-card";

/** Last index whose top is at or above `line`, or -1 before the first block. At the page bottom the last block is current. */
export function currentIndex(tops, line, atBottom = false) {
  if (atBottom && tops.length) return tops.length - 1;
  let at = -1;
  for (let i = 0; i < tops.length; i++) if (tops[i] <= line) at = i;
  return at;
}

export function outlineMark(p, blockId, type) {
  const b = p.blocks?.[blockId];
  if (!b) return null;
  if (type === "exercise") return b.passed ? "passed" : b.attempts > 0 ? "tried" : null;
  if (type === "playground" || type === "stepper") return "done";
  return null;
}

export function resumeOffer(p, lessonId, outline, hash) {
  if (hash) return null;
  const at = p.lessons?.[lessonId]?.at;
  if (!at) return null;
  const i = outline.findIndex(o => o.id === at);
  if (i <= 0) return null;
  return { id: at, n: outline[i].n, text: outline[i].text };
}

export function isTypingTarget(el) {
  return !!el?.closest?.(TYPING);
}

const SAVE_EVERY_MS = 1000;

/** Throttled writer with a trailing save: the latest requested id is always written, at most once per `interval`. */
export function positionSaver(save, { interval = SAVE_EVERY_MS, now = Date.now, setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
  let last = -Infinity, pending = null, timer = null;
  const write = () => {
    if (timer != null) { clearTimer(timer); timer = null; }
    if (pending == null) return;
    const id = pending;
    pending = null; last = now();
    save(id);
  };
  return {
    request(id) {
      pending = id;
      const wait = last + interval - now();
      if (wait <= 0) write();
      else if (timer == null) timer = setTimer(write, wait);
    },
    flush: write,
  };
}

export function mountLessonNav(doc, { lessonId, outline, fixture = false }) {
  const win = doc.defaultView;
  const blocks = [...doc.querySelectorAll("article.lesson > section.block")];
  const bar = doc.querySelector(".lesson-bar");
  if (!blocks.length || !bar) return;
  const pos = bar.querySelector('[data-part="pos"]');
  const pbar = bar.querySelector(".p-bar");
  const prevBtn = bar.querySelector(".bar-prev");
  const nextBtn = bar.querySelector(".bar-next");
  const items = new Map([...doc.querySelectorAll(".lesson-outline li[data-block-id]")].map(li => [li.dataset.blockId, li]));
  const M = blocks.length;
  const reduced = () => !!win.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  let fill = pbar?.querySelector("span");
  if (pbar && !fill) { fill = doc.createElement("span"); pbar.appendChild(fill); }

  const barHeight = () => bar.getBoundingClientRect().height;
  const setBarHeight = () => doc.documentElement.style.setProperty("--bar-h", `${Math.ceil(barHeight())}px`);

  // --- Marks
  const paintMarks = () => {
    const p = load();
    for (const o of outline) {
      const mark = items.get(o.id)?.querySelector(".mark");
      if (!mark) continue;
      const kind = outlineMark(p, o.id, o.type);
      mark.className = kind ? `mark ${kind}` : "mark";
      mark.textContent = kind === "passed" || kind === "done" ? "✓" : kind === "tried" ? "✗" : "";
    }
  };

  // --- Resume offer
  const resumeEl = doc.querySelector(".resume");
  const offer = resumeOffer(load(), lessonId, outline, win.location.hash);
  let offerOpen = false;
  const answer = () => { offerOpen = false; if (resumeEl) resumeEl.hidden = true; if (current >= 0) saver.request(blocks[current].id); };
  const go = (id) => doc.getElementById(id)?.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
  if (offer && resumeEl) {
    offerOpen = true;
    const label = doc.createElement("span");
    label.textContent = `Continue at block ${offer.n} · ${offer.text}`;
    const jump = doc.createElement("button");
    jump.type = "button"; jump.textContent = "Jump";
    jump.addEventListener("click", () => { go(offer.id); answer(); });
    const top = doc.createElement("button");
    top.type = "button"; top.textContent = "Start from the top";
    top.addEventListener("click", answer);
    resumeEl.replaceChildren(label, jump, top);
    resumeEl.hidden = false;
  }

  // --- Current block
  let current = -2;
  const saver = positionSaver(id => { if (!fixture && !offerOpen) setPosition(lessonId, id); });
  const update = () => {
    const line = Math.ceil(barHeight()) + 9; // scroll-margin is ceil(bar)+8; +1 absorbs sub-pixel scroll snapping
    const i = currentIndex(blocks.map(b => b.getBoundingClientRect().top), line, win.innerHeight + win.scrollY >= doc.documentElement.scrollHeight - 2);
    if (i === current) return;
    current = i;
    if (pos) pos.textContent = i < 0 ? `${M} blocks` : `Block ${i + 1} of ${M}`;
    if (fill) fill.style.width = `${i < 0 ? 0 : Math.round(((i + 1) / M) * 100)}%`;
    if (pbar) pbar.setAttribute("aria-valuenow", String(i < 0 ? 0 : Math.round(((i + 1) / M) * 100)));
    for (const [id, li] of items) {
      if (id === blocks[i]?.id) li.setAttribute("aria-current", "location"); else li.removeAttribute("aria-current");
    }
    if (prevBtn) prevBtn.disabled = i <= 0;
    if (nextBtn) nextBtn.disabled = i >= M - 1;
    if (offerOpen && offer && i + 1 >= offer.n) answer();
    if (!fixture && !offerOpen && i >= 0) saver.request(blocks[i].id);
  };
  let queued = false;
  const schedule = () => {
    if (queued) return;
    queued = true;
    win.requestAnimationFrame(() => { queued = false; update(); });
  };

  // --- Stepping
  const step = (d) => {
    if (current < 0 && d < 0) return;
    const target = blocks[Math.min(M - 1, Math.max(0, (current < 0 ? (d > 0 ? -1 : 0) : current) + d))];
    target?.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
  };
  prevBtn?.addEventListener("click", () => step(-1));
  nextBtn?.addEventListener("click", () => step(1));
  doc.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;
    if (e.key === "j" || e.key === "ArrowRight") step(1);
    else if (e.key === "k" || e.key === "ArrowLeft") step(-1);
  });

  win.addEventListener("scroll", schedule, { passive: true });
  win.addEventListener("resize", () => { setBarHeight(); schedule(); });
  doc.addEventListener("progress:block", paintMarks);
  win.addEventListener("pagehide", saver.flush);
  doc.addEventListener("visibilitychange", () => { if (doc.visibilityState === "hidden") saver.flush(); });

  setBarHeight();
  for (const b of blocks) b.style.scrollMarginTop = "calc(var(--bar-h, 61px) + 8px)";
  paintMarks();
  // The bar height is only known now; a #block link was placed with the CSS fallback, so land it again.
  if (win.location.hash.length > 1) {
    let id = win.location.hash.slice(1);
    try { id = decodeURIComponent(id); } catch {}
    doc.getElementById(id)?.scrollIntoView({ block: "start" });
  }
  update();
}
