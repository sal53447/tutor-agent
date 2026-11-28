// Portal runtime: reads progress once and fills every data-slot on the home, course, module and
// progress pages (see scripts/portal.mjs for the markup contract). Also exports fillNav for review.js.
// A slot with no progress keeps its static fallback; every slot ends up marked data-filled.

import { h, toast, applyTheme, themeButton } from "./ui.js";
import { load, reset, exportJSON, importJSON } from "./progress.js";
import {
  pct, lessonState, courseStats, continueTarget, dueCards, newCards,
  recentExercises, reviewHealth, relativeDay,
} from "./stats.js";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const $$ = (root, sel) => [...root.querySelectorAll(sel)];
const part = (root, name) => root.querySelector(`[data-part="${name}"]`);
const setText = (root, name, text) => { const el = part(root, name); if (el) el.textContent = text; };
const slots = name => $$(document, `[data-slot="${name}"]`);

function setBar(root, percent) {
  const bar = part(root, "bar");
  if (!bar) return;
  bar.setAttribute("aria-valuenow", String(percent));
  const fill = bar.querySelector("span");
  if (fill) fill.style.width = `${percent}%`;
}

const STATE = {
  new: ["Not started", ""],
  started: ["In progress", "acc"],
  read: ["Read", "acc"],
  done: ["Done", "ok"],
};
function setChip(el, state) {
  const [text, cls] = STATE[state];
  el.textContent = text;
  el.classList.remove("acc", "ok");
  if (cls) el.classList.add(cls);
}

/** One state for a group of lessons: done when all are, new when none has activity. */
function groupState(p, data, ids) {
  const states = ids.map(id => lessonState(p, data.lessons[id]).state);
  if (states.length && states.every(s => s === "done")) return "done";
  return states.every(s => s === "new") ? "new" : "started";
}

/** Continue target inside one course (null when all its lessons are done). */
const courseTarget = (p, data, slug) => continueTarget(p, { lessons: data.lessons, order: data.courses[slug].lessons });

// --- Nav (every page, including review.html)

function fillNavDue(el, p, data) {
  const n = dueCards(p, data).length;
  el.textContent = `${n} due`;
  el.hidden = n === 0;
}

export function fillNav(p, data) {
  run("nav-due", el => fillNavDue(el, p, data));
  run("theme", el => el.replaceChildren(themeButton()));
}

// --- Home

function fillContinue(el, p, data) {
  const t = continueTarget(p, data);
  const go = part(el, "go"), course = part(el, "course");
  if (!t) {
    setText(el, "label", "All done");
    setText(el, "title", "Every lesson is complete");
    setText(el, "where", "Keep it fresh with spaced review");
    setBar(el, 100);
    if (go) { go.textContent = "Start review"; go.href = "/review.html"; }
    if (course) course.hidden = true;
    return;
  }
  if (t.fresh) return; // static fallback already says "Start with <first lesson>"
  const L = data.lessons[t.id];
  const c = data.courses[L.course], m = data.modules[`${L.course}/${L.module}`];
  const s = lessonState(p, L);
  setText(el, "label", "Continue where you left off");
  setText(el, "title", L.title);
  setText(el, "where", `${c.title} · ${m.title}`);
  setBar(el, pct(s.passed, s.total));
  const blockN = t.at ? L.outline.find(o => o.id === t.at)?.n : null;
  if (go) { go.textContent = "Continue lesson"; go.href = t.at ? `${L.path}#${t.at}` : L.path; }
  if (blockN) setText(el, "where", `${c.title} · ${m.title} · block ${blockN}`);
  if (course) course.href = c.url;
}

function fillDue(el, p, data) {
  const due = dueCards(p, data);
  const fresh = newCards(p, data);
  const total = Object.values(data.lessons).reduce((n, L) => n + L.cards, 0);
  setText(el, "title", due.length ? plural(due.length, "card") + " due" : "Nothing due");
  const split = part(el, "split");
  if (split) {
    const perCourse = Object.entries(data.courses)
      .map(([slug, c]) => [c.title, due.filter(id => data.lessons[id.split("-")[0]]?.course === slug).length])
      .filter(([, n]) => n > 0);
    split.replaceChildren(...perCourse.map(([title, n]) => h("span", { class: "chip" }, `${title}: ${n}`)));
    split.hidden = !due.length;
  }
  setText(el, "note", !total ? "No recall cards yet" : fresh ? `${plural(fresh, "new card")} not seen yet` : "No new cards waiting");
}

function fillCourseProgress(el, p, data) {
  const slug = el.dataset.course;
  const cs = courseStats(p, data, slug);
  const state = groupState(p, data, data.courses[slug].lessons);
  setBar(el, pct(cs.lessonsDone, cs.lessons));
  setText(el, "text", `${cs.lessonsDone} of ${plural(cs.lessons, "lesson")} done`);
  const cta = part(el, "cta");
  if (!cta || state === "new") return;
  const t = courseTarget(p, data, slug);
  cta.textContent = t ? "Continue" : "Review";
  cta.href = t ? data.lessons[t.id].path : "/review.html";
}

// --- Course and module

function fillCourseStatus(el, p, data) {
  setChip(el, groupState(p, data, data.courses[el.dataset.course].lessons));
}

function fillCourseCta(el, p, data) {
  const slug = el.dataset.course;
  if (groupState(p, data, data.courses[slug].lessons) === "new") return;
  const t = courseTarget(p, data, slug);
  if (!t) { el.textContent = "Course complete: start review"; el.href = "/review.html"; return; }
  const L = data.lessons[t.id];
  el.textContent = `Continue: ${L.title}`;
  el.href = L.path;
}

function fillCourseStats(el, p, data) {
  const cs = courseStats(p, data, el.dataset.course);
  setBar(el, pct(cs.lessonsDone, cs.lessons));
  setText(el, "lessons", `${cs.lessonsDone} of ${cs.lessons}`);
  setText(el, "exercises", `${cs.exercisesPassed} of ${cs.exercises}`);
  setText(el, "due", String(cs.due));
}

function fillModuleProgress(el, p, data) {
  const ids = data.modules[el.dataset.module].lessons;
  let done = 0, passed = 0, total = 0;
  for (const id of ids) {
    const s = lessonState(p, data.lessons[id]);
    if (s.state === "done") done++;
    passed += s.passed;
    total += s.total;
  }
  setBar(el, pct(done, ids.length));
  setText(el, "text", [`${done} of ${plural(ids.length, "lesson")}`, total ? `${passed} of ${plural(total, "exercise")}` : ""].filter(Boolean).join(" · "));
}

function fillLessonCard(el, p, data, target) {
  const L = data.lessons[el.dataset.lesson];
  const s = lessonState(p, L);
  const status = part(el, "status");
  if (status) setChip(status, s.state);
  const go = part(el, "go");
  if (go) go.textContent = s.state === "new" ? "Start" : s.state === "done" ? "Reread" : "Continue";
  if (s.total) setText(el, "passed", `${s.passed} of ${plural(s.total, "exercise")} passed`);
  if (target && target.id === L.id) el.classList.add("is-next");
}

// --- Progress

function fillCourseRow(el, p, data) {
  const cs = courseStats(p, data, el.dataset.course);
  setBar(el, pct(cs.lessonsDone, cs.lessons));
  setText(el, "text", [`${cs.lessonsDone} of ${plural(cs.lessons, "lesson")}`, cs.exercises ? `${cs.exercisesPassed} of ${plural(cs.exercises, "exercise")}` : ""].filter(Boolean).join(" · "));
}

function fillRecent(el, p, data) {
  const items = recentExercises(p, data);
  if (!items.length) return; // keeps "No exercises yet."
  el.replaceChildren(...items.map(r => {
    const L = data.lessons[r.lessonId];
    return h("div", { class: "p-row" },
      h("span", { class: r.passed ? "chip ok" : "chip bad" }, r.passed ? "✓ Passed" : `✗ ${plural(r.attempts || 0, "try").replace(/^(\d+) trys$/, "$1 tries")}`),
      h("span", { class: "grow" }, `${L.title} · ${r.kind}`, " ", h("span", { class: "p-meta" }, r.blockId)),
      h("span", { class: "p-meta" }, r.lastSeen ? relativeDay(r.lastSeen) : ""),
      r.passed ? null : h("a", { class: "p-link", href: `${L.path}#${r.blockId}` }, "Retry"));
  }));
}

function fillReviewHealth(el, p, data) {
  const r = reviewHealth(p, data);
  setText(el, "rotation", String(r.inRotation));
  setText(el, "due", String(r.dueNow));
  const row = part(el, "good-row");
  if (row && r.lastGood !== null) {
    row.hidden = false;
    setText(el, "good", `${Math.round(r.lastGood * 100)}%`);
  }
}

/** Export / Import / Reset, same behaviour and copy as the old landing page. */
function wireData() {
  const on = (id, ev, fn) => document.getElementById(id)?.addEventListener(ev, fn);
  on("reset-progress", "click", () => {
    if (!confirm("Reset all progress (lessons, exercises, recall cards)?")) return;
    try { reset(); } catch { alert("Reset failed: the browser would not let this page change its storage."); return; }
    location.reload();
  });
  on("export-progress", "click", () => {
    let json;
    try { json = exportJSON(); } catch { alert("Export failed: could not read progress from browser storage."); return; }
    const blob = new Blob([json], { type: "application/json" });
    const a = h("a", { href: URL.createObjectURL(blob), download: "progress.json" });
    document.body.appendChild(a); a.click(); a.remove();
    toast("Exported progress.json — put it in progress/ for the tutor agent");
  });
  on("import-button", "click", () => document.getElementById("import-progress")?.click());
  on("import-progress", "change", async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      importJSON(await f.text()); // throws on bad JSON, wrong version, or a storage error
      toast("Progress imported");
      location.reload();
    } catch (err) {
      const why = err instanceof SyntaxError ? "the file is not valid JSON" : err.message;
      alert("Import failed: " + why);
      e.target.value = "";
    }
  });
}

function run(name, fn) {
  for (const el of slots(name)) {
    try { fn(el); } catch (e) { console.error(`portal: slot ${name} failed`, e); }
  }
}

export function boot() {
  applyTheme();
  const page = document.body.dataset.page;
  if (page === "progress") wireData(); // first: Reset must work even if a filler below fails
  const p = load();
  const data = JSON.parse(document.getElementById("portal-data").textContent);
  run("nav-due", el => fillNavDue(el, p, data));
  run("theme", el => el.replaceChildren(themeButton()));
  if (page === "home") {
    run("continue", el => fillContinue(el, p, data));
    run("due", el => fillDue(el, p, data));
    run("course-progress", el => fillCourseProgress(el, p, data));
  } else if (page === "course") {
    run("course-status", el => fillCourseStatus(el, p, data));
    run("course-cta", el => fillCourseCta(el, p, data));
    run("module-status", el => setChip(el, groupState(p, data, data.modules[el.dataset.module].lessons)));
    run("lesson-status", el => setChip(el, lessonState(p, data.lessons[el.dataset.lesson]).state));
    run("course-stats", el => fillCourseStats(el, p, data));
  } else if (page === "module") {
    const target = continueTarget(p, data);
    run("module-progress", el => fillModuleProgress(el, p, data));
    run("lesson-card", el => fillLessonCard(el, p, data, target));
  } else if (page === "progress") {
    run("course-row", el => fillCourseRow(el, p, data));
    run("recent", el => fillRecent(el, p, data));
    run("review-health", el => fillReviewHealth(el, p, data));
  }
  for (const el of $$(document, "[data-slot]")) el.dataset.filled = "";
}

if (typeof document !== "undefined" && document.body?.dataset.page && document.body.dataset.page !== "review") boot();
