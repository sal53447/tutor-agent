// Headless end-to-end check of the real pages in Chrome (via playwright-core + the installed
// Google Chrome, or the binary named by $CHROME). Starts the dev server on a spare port, then for every lesson (or the ones given):
//   - page loads with no console errors / uncaught exceptions / .widget-error elements
//   - lesson frame present (nav.lesson-outline, nav.lesson-pager); bar next/prev, outline click, j/k keys move "Block N of M"
//     (and j is ignored in an editor); exercise outline marks turn "passed"; resume offer (seeded lessons[id].at) and
//     #hash suppress it; 390px: no horizontal scroll, outline closed, bar visible (light and dark)
//   - each playground: Run → status is not "error"
//   - each fix/complete exercise: load the solution → Run tests → all pass; starter run → not all pass
//   - each predict exercise: "Run it" produces the expected output
//   - each stepper: Next through every step
//   - each recall deck: flip + grade the first card
// Portal (always runs, whatever lessons are named): home, every course and module page, progress and review,
//   - in light and dark: no console/page errors, nav.site-nav present, every [data-slot] filled
//   - seeded progress (first lesson passed, second lesson's first exercise failed twice, two cards due):
//     "2 due" chip, Continue card → second lesson, "1 of N" lessons in the course stats, Progress recent row + Retry link
//   - Progress buttons: Export (progress.json download), Import (round trip), bad import (alert, store unchanged), Reset
//   - 390px wide: no horizontal scroll on any portal page
// Fixture pages (always run): buildFixtures() renders tests/fixtures/pages/*.md to fixtures-out/, then each page
//   - 1100px: no widget errors; KaTeX inline + display rendered, stylesheet loaded (font KaTeX_Main)
//   - every plot: board drawn, sliders move by arrow keys, readouts stay finite and change
//   - light and dark: the first function line's stroke equals --acc (live toggle, no redraw)
//   - 390px: no horizontal page scroll, plot tick labels ≥ 11px, the long display formula scrolls in its box
// Lessons: plot blocks get the same plot check as fixtures.
//
//   npm run smoke                       everything (~1–2 min)
//   npm run smoke -- 1f 2c              only those lesson ids
//   npm run smoke -- --headed           watch it
//   CHROME=<path> npm run smoke         use that Chromium binary instead of Google Chrome

import { spawn } from "node:child_process";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const root = path.resolve(import.meta.dirname, "..");
const { allLessons } = await import(pathToFileURL(path.join(root, "assets", "manifest.js")));
const args = process.argv.slice(2);
const headed = args.includes("--headed");
const only = args.filter(a => !a.startsWith("--"));
// A free port, so several smoke runs (parallel authoring agents) don't collide.
import net from "node:net";
const PORT = await new Promise((resolve) => { const srv = net.createServer(); srv.listen(0, () => { const p = srv.address().port; srv.close(() => resolve(p)); }); });
const BASE = `http://localhost:${PORT}`;

const server = spawn(process.execPath, [path.join(root, "scripts", "dev.mjs")], { env: { ...process.env, PORT: String(PORT) }, stdio: "ignore" });
// Kill the dev server on every exit path, including uncaught errors.
process.on("exit", () => server.kill());
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => process.exit(130));
process.on("uncaughtException", (e) => { console.error(e); process.exit(1); });
process.on("unhandledRejection", (e) => { console.error(e); process.exit(1); });
await new Promise(r => setTimeout(r, 400));

// CHROME=<path> runs a specific Chromium binary (e.g. Playwright's cached one on servers without Google Chrome).
const browser = await chromium.launch(process.env.CHROME
  ? { executablePath: process.env.CHROME, headless: !headed }
  : { channel: "chrome", headless: !headed });
const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } });
ctx.setDefaultTimeout(8000);
const failures = [];
const fail = (where, msg) => { failures.push(`${where}: ${msg}`); console.log(`  ✗ ${where}: ${msg}`); };

async function withPage(url, fn) {
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push("pageerror: " + e.message));
  page.on("console", m => { if (m.type() === "error") errors.push("console: " + m.text()); });
  try {
    await page.goto(BASE + url, { waitUntil: "networkidle" });
    await fn(page, errors);
  } catch (e) { fail(url, e.message.split("\n")[0]); }
  for (const e of errors) fail(url, e);
  await page.close();
}

// --- portal: home, course, module, progress, review
const { courses } = await import(pathToFileURL(path.join(root, "assets", "manifest.js")));
const { lessonFacts, parseSource } = await import(pathToFileURL(path.join(root, "scripts", "build.mjs")));
const { readFile, writeFile, mkdtemp } = await import("node:fs/promises");
const { tmpdir } = await import("node:os");
const PKEY = "curriculum-progress-v3";
const portalUrls = ["/", ...courses().flatMap(c => [c.url, ...c.modules.map(m => m.url)]), "/progress.html", "/review.html"];

// A fresh context per theme / seeded state, so init scripts never stack.
async function portalCtx({ theme = "light", seed = null, viewport = { width: 1100, height: 900 } } = {}) {
  const c = await browser.newContext({ viewport });
  c.setDefaultTimeout(8000);
  // Seed only when the key is absent, so Reset (which writes an empty store) isn't re-seeded on reload.
  await c.addInitScript(([theme, seed, key]) => {
    try {
      localStorage.setItem("curriculum-theme", theme);
      if (seed && localStorage.getItem(key) === null) localStorage.setItem(key, seed);
    } catch {}
  }, [theme, seed && JSON.stringify(seed), PKEY]);
  return c;
}
async function inPortal(c, url, fn) {
  const page = await c.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push("pageerror: " + e.message));
  page.on("console", m => { if (m.type() === "error") errors.push("console: " + m.text()); });
  try {
    await page.goto(BASE + url, { waitUntil: "networkidle" });
    await fn(page);
  } catch (e) { fail(url, e.message.split("\n")[0]); }
  for (const e of errors) fail(url, e);
  await page.close();
}
const expect = (where, what, got, want) => { if (got !== want) fail(where, `${what}: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`); };
const dueChip = (page) => page.locator('[data-slot="nav-due"]').evaluate(el => el.hidden ? "" : el.textContent.trim());

// 1. every page, both themes, empty progress
for (const theme of ["light", "dark"]) {
  const c = await portalCtx({ theme });
  for (const url of portalUrls) {
    await inPortal(c, url, async (page) => {
      if (!(await page.locator("nav.site-nav").count())) fail(`${url} [${theme}]`, "no nav.site-nav");
      const unfilled = await page.locator("[data-slot]:not([data-filled])").evaluateAll(els => els.map(e => e.dataset.slot));
      if (unfilled.length) fail(`${url} [${theme}]`, "slots never filled: " + unfilled.join(", "));
      const t = await page.evaluate(() => document.documentElement.dataset.theme);
      if (t !== theme) fail(`${url} [${theme}]`, `theme applied is ${t}`);
    });
  }
  await c.close();
}
console.log(`portal: ${portalUrls.length} pages × 2 themes`);

// 1b. review page: if a card has math, the KaTeX stylesheet is added at runtime and applied.
// Conditional: no real recall card has math today, so this branch only runs once one does.
{
  const c = await portalCtx();
  await inPortal(c, "/review.html", async (page) => {
    await page.locator("select").selectOption("all");
    await page.locator("button", { hasText: "Start" }).click();
    if (!(await page.locator("#review-deck .katex").count())) return;
    if (!(await page.locator('link[href="/assets/vendor/katex/katex.min.css"]').count())) fail("/review.html", "math card but no KaTeX stylesheet link");
    const font = await page.locator("#review-deck .katex").first().evaluate(el => getComputedStyle(el).fontFamily);
    if (!font.includes("KaTeX_Main")) fail("/review.html", `review math font-family is "${font}"`);
  });
  await c.close();
}

// 2. seeded progress, built from the real first two lessons
const course = courses()[0];
const [L1, L2] = course.lessons;
const facts = {};
for (const l of [L1, L2]) facts[l.id] = { text: await readFile(path.join(root, l.src), "utf8") };
const f1 = lessonFacts(facts[L1.id].text, L1.id), f2 = lessonFacts(facts[L2.id].text, L2.id);
const recall1 = parseSource(facts[L1.id].text).blocks.filter(b => b.type === "recall");
const cardKeys = recall1.flatMap(b => Array.from({ length: b.body.split("\n").filter(x => /^###\s+/.test(x)).length }, (_, i) => `${L1.id}-${b.num}#${i}`)).slice(0, 2);
if (cardKeys.length < 2 || !f1.exercises.length || !f2.exercises.length) throw new Error("smoke fixture needs recall cards in the first lesson and exercises in the first two");
const stamp = new Date().toISOString(), earlier = new Date(Date.now() - 7200e3).toISOString(), hourAgo = new Date(Date.now() - 3600e3).toISOString();
const seed = { version: 3, lessons: {}, blocks: {}, cards: {} };
for (const e of f1.exercises) seed.blocks[e.id] = { passed: true, attempts: 1, lastSeen: earlier };
const retryId = f2.exercises[0].id;
seed.blocks[retryId] = { passed: false, attempts: 2, lastSeen: stamp };
seed.lessons[L2.id] = { read: null, opened: earlier, counts: {}, at: retryId };
for (const k of cardKeys) seed.cards[k] = { due: hourAgo, interval: 1, reps: 1, lastGrade: "good" };

const sc = await portalCtx({ seed });
await inPortal(sc, "/", async (page) => {
  expect("/ seeded", "nav due chip", await dueChip(page), "2 due");
  const href = await page.locator('[data-slot="continue"] [data-part="go"]').getAttribute("href");
  if (!href.startsWith(L2.path)) fail("/ seeded", `Continue card link ${href}, expected ${L2.path}...`);
  if (!href.endsWith("#" + retryId)) fail("/ seeded", `Continue link ${href} does not end #${retryId}`);
});
await inPortal(sc, course.url, async (page) => {
  const t = await page.locator('[data-slot="course-stats"] [data-part="lessons"]').textContent();
  if (!t.includes(`1 of ${course.lessons.length}`)) fail(course.url + " seeded", `course stats lessons "${t}", expected "1 of ${course.lessons.length}"`);
});
await inPortal(sc, "/progress.html", async (page) => {
  const first = page.locator('[data-slot="recent"] .p-row').first();
  const text = await first.innerText();
  if (!text.includes(retryId)) fail("/progress.html seeded", `first recent row lacks ${retryId}: ${text.replace(/\s+/g, " ")}`);
  if (!text.includes("2 tries")) fail("/progress.html seeded", `first recent row lacks "2 tries": ${text.replace(/\s+/g, " ")}`);
  const href = await first.locator("a", { hasText: "Retry" }).getAttribute("href");
  if (!href.endsWith("#" + retryId)) fail("/progress.html seeded", `Retry href ${href} does not end #${retryId}`);
});
console.log("portal: seeded progress ok");

// 3. data buttons (own context, so Reset doesn't touch the others)
const dc = await portalCtx({ seed });
const dir = await mkdtemp(path.join(tmpdir(), "smoke-"));
await inPortal(dc, "/progress.html", async (page) => {
  const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#export-progress")]);
  expect("export", "filename", dl.suggestedFilename(), "progress.json");
  const exported = path.join(dir, "progress.json");
  await dl.saveAs(exported);

  // clear the seed first, so a due chip after the import can only come from the import
  await page.evaluate(k => localStorage.removeItem(k), PKEY);
  await Promise.all([page.waitForNavigation(), page.setInputFiles("#import-progress", exported)]);
  await page.waitForLoadState("networkidle");
  await page.waitForFunction(() => document.querySelector('[data-slot="nav-due"]')?.dataset.filled !== undefined);
  expect("import", "due chip after reload", await dueChip(page), "2 due");

  const before = await page.evaluate(k => localStorage.getItem(k), PKEY);
  const notJson = path.join(dir, "notjson.txt");
  await writeFile(notJson, "not json");
  for (const [label, file, content] of [["wrong version", path.join(dir, "bad.json"), '{"version":2}'], ["not JSON", notJson, null]]) {
    if (content !== null) await writeFile(file, content);
    let msg = null;
    page.once("dialog", d => { msg = d.message(); d.accept(); });
    await page.setInputFiles("#import-progress", file);
    await page.waitForTimeout(500);
    if (!msg || !msg.includes("Import failed")) fail("bad import (" + label + ")", `dialog was ${JSON.stringify(msg)}`);
    expect("bad import (" + label + ")", "localStorage unchanged", await page.evaluate(k => localStorage.getItem(k), PKEY), before);
  }

  page.once("dialog", d => d.accept());
  await Promise.all([page.waitForNavigation(), page.click("#reset-progress")]);
  await page.waitForLoadState("networkidle");
  expect("reset", "due chip", await dueChip(page), "");
});
await inPortal(dc, "/", async (page) => {
  const title = await page.locator('[data-slot="continue"] [data-part="title"]').textContent();
  if (!/^Start with/.test(title.trim())) fail("/ after reset", `Continue title "${title.trim()}"`);
});
console.log("portal: export / import / bad import / reset ok");

// 4. phone width
const pc = await portalCtx({ seed, viewport: { width: 390, height: 844 } });
for (const url of portalUrls) {
  await inPortal(pc, url, async (page) => {
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    if (w > 390) fail(url + " [390px]", `scrollWidth ${w} > 390`);
  });
}
console.log("portal: phone width ok");
for (const c of [sc, dc, pc]) await c.close();

// --- plots: shared by fixture pages and real lessons
// Every plot draws its board with tick labels on both axes inside it, every readout is a finite
// number, and two ArrowRight presses on each slider (ArrowLeft when it already sits at its max)
// change a readout or the first function graph's path.
async function checkPlots(page, where) {
  const plots = await page.locator('section.block[data-block="plot"]').all();
  for (const pl of plots) {
    const id = await pl.getAttribute("id");
    await pl.locator(".plot-board svg").first().waitFor({ timeout: 8000 });
    const ticks = await pl.evaluate((el) => {
      const box = el.querySelector(".plot-board").getBoundingClientRect();
      const inside = (axis) => [...el.querySelectorAll(`.plot-board .plot-tick-${axis}`)].filter((t) => {
        if (!t.textContent.trim() || getComputedStyle(t).visibility === "hidden") return false;
        const r = t.getBoundingClientRect();
        return r.width > 0 && r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom;
      }).length;
      return { x: inside("x"), y: inside("y") };
    });
    for (const axis of ["x", "y"]) if (!ticks[axis]) fail(where, `plot #${id}: no ${axis}-axis tick label inside the board`);
    const fnPath = () => pl.evaluate((el) => el.querySelector(".plot-fn")?.getAttribute("d") ?? null);
    const outs = pl.locator(".plot-readouts output");
    const read = async () => (await outs.allTextContents()).map(t => t.trim());
    const finite = (vals, when) => {
      for (const v of vals) if (!Number.isFinite(Number(v)) || v === "") fail(where, `plot #${id}: readout "${v}" is not a finite number ${when}`);
    };
    let before = await read();
    finite(before, "at load");
    for (const slider of await pl.locator(".plot-params input[type=range]").all()) {
      const name = await slider.getAttribute("aria-label");
      const v0 = await slider.inputValue(), d0 = await fnPath();
      await slider.focus();
      for (const key of ["ArrowRight", "ArrowRight"]) await page.keyboard.press(key);
      if ((await slider.inputValue()) === v0) for (const key of ["ArrowLeft", "ArrowLeft"]) await page.keyboard.press(key);
      if ((await slider.inputValue()) === v0) { fail(where, `plot #${id}: slider ${name} does not move with the arrow keys`); continue; }
      const after = await read();
      finite(after, `after moving ${name}`);
      const readoutMoved = after.some((v, i) => v !== before[i]), curveMoved = d0 !== null && (await fnPath()) !== d0;
      if (!readoutMoved && !curveMoved) fail(where, `plot #${id}: moving ${name} changed no readout and not the first curve`);
      before = after;
    }
  }
  return plots.length;
}

// --- fixture pages: test pages outside the manifest (tests/fixtures/pages → fixtures-out/), always run
// 1100px: no widget errors, KaTeX rendered (inline + display) with its stylesheet, plots pass checkPlots,
// the first function line follows a live light/dark toggle (stroke = --acc); 390px: no horizontal page scroll,
// plot tick labels ≥ 11px, the long display formula scrolls inside its own box.
const { buildFixtures } = await import(pathToFileURL(path.join(root, "scripts", "build.mjs")));
const { readdir } = await import("node:fs/promises");
// Walk every stepper to its last step; at each step fail on NaN/undefined in any SVG attribute of the stage.
// Text content is not checked. Returns the stepper count.
// With opts.minLabel, also fail when a non-empty .st-svg text is shorter than that many px after the last step.
async function walkSteppers(page, where, opts = {}) {
  const sel = 'section.block[data-block="stepper"]';
  const inDom = await page.locator(sel).count();
  try {
    await page.waitForFunction(sel => [...document.querySelectorAll(sel)].every(b => b.querySelector(".st-stage svg, .widget-error")), sel, { timeout: 8000 });
  } catch { fail(where, "steppers did not mount within 8s (no .st-stage svg or .widget-error)"); return 0; }
  for (const e of await page.locator(`${sel} .widget-error`).allTextContents()) fail(where, "widget error: " + e);
  const steppers = await page.locator(sel).all();
  if (steppers.length < inDom) fail(where, `${inDom} stepper blocks in the page, walked ${steppers.length}`);
  for (const st of steppers) {
    const sid = await st.getAttribute("id");
    const next = st.locator("button.btn.primary", { hasText: "Next step" });
    const bad = () => st.evaluate(el => {
      const out = [];
      for (const svg of el.querySelectorAll(".st-stage svg")) for (const n of [svg, ...svg.querySelectorAll("*")])
        for (const a of n.attributes) if (/NaN|undefined/.test(a.value)) out.push(`<${n.tagName.toLowerCase()} ${a.name}="${a.value}">`);
      return out;
    });
    let guard = 0, step = 0;
    for (;;) {
      const b = await bad();
      if (b.length) fail(where, `stepper #${sid} step ${step}: bad SVG attribute ${b.slice(0, 3).join(" ")}`);
      let off;
      try { off = await next.isDisabled({ timeout: 3000 }); }
      catch { fail(where, `stepper #${sid} step ${step}: no "Next step" button`); break; }
      if (off || guard++ >= 60) break;
      await next.click();
      step++;
    }
    if (!(await st.evaluate(el => el.classList.contains("done")))) fail(where, `stepper #${sid} never reached the last step`);
    if (opts.minLabel) {
      const tiny = await st.locator(".st-svg text").evaluateAll((els, min) => els.filter(e => e.textContent.trim() && e.getBoundingClientRect().height < min).length, opts.minLabel);
      if (tiny) fail(where, `stepper #${sid}: ${tiny} stepper labels render under ${opts.minLabel}px tall`);
    }
  }
  return steppers.length;
}

let fixtureIds = [];
try {
  const fx = await buildFixtures();
  for (const e of fx.errors) fail("fixtures", e);
  fixtureIds = (await readdir(path.join(root, "fixtures-out"))).filter(f => f.endsWith(".html")).map(f => f.slice(0, -5)).sort();
} catch (e) { fail("fixtures", e.message); }
for (const id of fixtureIds) {
  const url = `/fixtures-out/${id}.html`;
  await withPage(url, async (page) => {
    const summary = [];
    // widgets mount asynchronously; the plot board is the last thing to appear
    await page.waitForFunction(() => [...document.querySelectorAll('section.block[data-block="plot"]')].every(b => b.querySelector(".plot-board svg, .widget-error")));
    for (const b of await page.locator(".widget-error").allTextContents()) fail(id, "widget error: " + b);
    const katex = await page.locator(".katex").count(), display = await page.locator(".math-display .katex").count();
    const wantsMath = await page.locator('link[href="/assets/vendor/katex/katex.min.css"], .math-display').count();
    if (wantsMath && (katex < 1 || display < 1)) fail(id, `math: ${katex} .katex, ${display} .math-display .katex (want ≥ 1 each)`);
    else if (wantsMath) {
      const font = await page.locator(".katex").first().evaluate(el => getComputedStyle(el).fontFamily);
      if (!font.includes("KaTeX_Main")) fail(id, `math: .katex font-family is "${font}", KaTeX stylesheet not loaded`);
    }
    const plots = await checkPlots(page, id);
    if (plots) {
      summary.push("plot");
      for (const theme of ["light", "dark"]) {
        const [stroke, acc] = await page.evaluate(async (theme) => {
          document.documentElement.dataset.theme = theme;
          await new Promise(r => setTimeout(r, 150)); // JSXGraph's 100ms colour transition
          const probe = document.body.appendChild(Object.assign(document.createElement("span"), { style: "color: var(--acc)" }));
          const acc = getComputedStyle(probe).color;
          probe.remove();
          const fn = document.querySelector(".plot-fn");
          return [fn ? getComputedStyle(fn).stroke : null, acc];
        }, theme);
        if (stroke !== acc) fail(id, `plot [${theme}]: function line stroke ${stroke}, want --acc ${acc}`);
      }
    }
    if (katex) summary.push("math");
    const nSteppers = await walkSteppers(page, id);
    if (nSteppers) summary.push(`${nSteppers} stepper${nSteppers === 1 ? "" : "s"}`);
    console.log(`${id} ok${summary.length ? " — " + summary.join(", ") : ""}`);
  });
}
if (fixtureIds.length) {
  const fc = await portalCtx({ viewport: { width: 390, height: 844 } });
  for (const id of fixtureIds) {
    const url = `/fixtures-out/${id}.html`;
    await inPortal(fc, url, async (page) => {
      await page.waitForFunction(() => [...document.querySelectorAll('section.block[data-block="plot"]')].every(b => b.querySelector(".plot-board svg, .widget-error")));
      const w = await page.evaluate(() => document.documentElement.scrollWidth);
      if (w > 390) fail(id + " [390px]", `scrollWidth ${w} > 390`);
      const small = await page.locator(".plot-board .JXGtext").evaluateAll(els => els.map(e => parseFloat(getComputedStyle(e).fontSize)).filter(px => !(px >= 11)));
      if (small.length) fail(id + " [390px]", `${small.length} plot tick labels under 11px (${small.slice(0, 3).join(", ")})`);
      for (const b of await page.locator(".widget-error").allTextContents()) fail(id + " [390px]", "widget error: " + b);
      await walkSteppers(page, id + " [390px]", { minLabel: 9 });
      const scrolls = await page.locator(".math-display").evaluateAll(els => els.some(e => e.scrollWidth > e.clientWidth));
      if (await page.locator(".math-display").count() && !scrolls) fail(id + " [390px]", "no .math-display scrolls sideways (the long formula should)");
    });
  }
  await fc.close();
  console.log(`fixtures: ${fixtureIds.length} page${fixtureIds.length === 1 ? "" : "s"} at 1100px (light/dark) and 390px`);
}


// --- lesson navigation helpers
const posText = (page) => page.locator('.lesson-bar [data-part="pos"]').textContent();
async function expectPos(page, id, what, want) {
  try { await page.waitForFunction(w => document.querySelector('.lesson-bar [data-part="pos"]')?.textContent === w, want, { timeout: 4000 }); }
  catch { fail(id, `${what}: position should read "${want}", reads "${await posText(page)}"`); return false; }
  return true;
}
async function checkNavigation(page, id) {
  const M = await page.locator("article.lesson > section.block").count();
  if (M < 4) { fail(id, `only ${M} blocks, navigation checks need at least 4`); return; }
  // bar buttons
  await page.locator(".bar-next").click();
  if (!(await expectPos(page, id, "first .bar-next click", "Block 1 of " + M))) return;
  await page.locator(".bar-next").click();
  await expectPos(page, id, "second .bar-next click", "Block 2 of " + M);
  // outline entry 3
  const entries = page.locator(".lesson-outline li[data-block-id]");
  await entries.nth(2).locator("a").click();
  if (await expectPos(page, id, "outline entry 3", "Block 3 of " + M)) {
    const cur = await page.locator('.lesson-outline li[aria-current="location"]').evaluateAll(els => els.map(e => e.dataset.blockId));
    const third = await entries.nth(2).getAttribute("data-block-id");
    if (cur.length !== 1 || cur[0] !== third) fail(id, `outline aria-current is ${JSON.stringify(cur)}, expected [${third}]`);
  }
  // keys, body focused
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press("j");
  await expectPos(page, id, "key j", "Block 4 of " + M);
  await page.keyboard.press("k");
  await expectPos(page, id, "key k", "Block 3 of " + M);
  // keys inside an editor are typing, not navigation
  const ta = page.locator('section.block[data-block="playground"] .editor-ta').first();
  if (await ta.count()) {
    await ta.focus();
    await page.waitForTimeout(800); // let any focus scroll settle
    const before = await posText(page);
    await page.keyboard.press("j");
    await page.waitForTimeout(800);
    const after = await posText(page);
    if (after !== before) fail(id, `j inside a playground editor moved the position: "${before}" → "${after}"`);
    await page.keyboard.press("Backspace"); // take the typed "j" back out so the Run later sees the original code
  }
  // page bottom: the last block is current and there is nothing further
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  if (await expectPos(page, id, "page bottom", `Block ${M} of ${M}`)) {
    if (!(await page.locator(".bar-next").isDisabled())) fail(id, "at the page bottom .bar-next is still enabled");
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await expectPos(page, id, "back at the top", `${M} blocks`);
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press("k");
  await page.waitForTimeout(400);
  if ((await posText(page)) !== `${M} blocks`) fail(id, `key k at the top moved the position to "${await posText(page)}"`);
}

// --- lessons
const blockIds = {};
const lessons = allLessons().filter(l => !only.length || only.includes(l.id));
for (const l of lessons) {
  await withPage(l.path, async (page) => {
    await page.locator("nav.lesson-outline").waitFor({ timeout: 5000 });
    await page.locator("nav.lesson-pager").waitFor({ timeout: 5000 });
    blockIds[l.id] = await page.locator("article.lesson > section.block").evaluateAll(els => els.map(e => e.id));
    await checkNavigation(page, l.id);
    const bad = await page.locator(".widget-error").allTextContents();
    for (const b of bad) fail(l.id, "widget error: " + b);
    const summary = [];

    for (const pg of await page.locator('section.block[data-block="playground"]').all()) {
      await pg.locator("button", { hasText: "Run" }).first().click();
      await pg.locator(".sb-status:not(:has-text('running'))").waitFor({ timeout: 8000 });
      const st = await pg.locator(".sb-status").textContent();
      if (/error|timed out/.test(st)) fail(l.id, `playground #${await pg.getAttribute("id")} → ${st}: ${(await pg.locator(".sb-line.error").allTextContents()).join(" | ")}`);
      summary.push("playground");
    }
    for (const ex of await page.locator('section.block[data-block="exercise"]').all()) {
      const id = await ex.getAttribute("id"), kind = await ex.getAttribute("data-kind");
      if (kind === "fix" || kind === "complete") {
        await ex.locator("button", { hasText: "Run tests" }).click();
        await ex.locator(".sb-status:not(:has-text('running'))").waitFor({ timeout: 8000 });
        const starterPassed = await ex.evaluate(el => el.classList.contains("passed"));
        if (starterPassed) fail(l.id, `exercise #${id}: starter already passes`);
        await ex.locator("button", { hasText: "Show solution" }).click();
        await ex.locator("button", { hasText: "Load into editor" }).click();
        await ex.locator("button", { hasText: "Run tests" }).click();
        await ex.locator(".sb-status:not(:has-text('running'))").waitFor({ timeout: 8000 });
        const passed = await ex.evaluate(el => el.classList.contains("passed"));
        if (!passed) fail(l.id, `exercise #${id}: solution fails: ${(await ex.locator(".ex-tests li.fail, .sb-line.error").allTextContents()).join(" | ")}`);
      } else if (kind === "mcq") {
        const spec = JSON.parse(await ex.locator(':scope > script[type="application/json"]').textContent());
        for (const i of [].concat(spec.answer)) await ex.locator(`input[value="${i}"]`).check();
        await ex.locator("button", { hasText: "Check" }).click();
        if (!(await ex.evaluate(el => el.classList.contains("passed")))) fail(l.id, `mcq #${id}: the right answer was not marked passed`);
      } else if (kind === "predict") {
        const spec = JSON.parse(await ex.locator(':scope > script[type="application/json"]').textContent());
        await ex.locator("textarea.predict-input").fill(spec.expected);
        await ex.locator("button", { hasText: "Check" }).click();
        if (!(await ex.evaluate(el => el.classList.contains("passed")))) fail(l.id, `predict #${id}: the expected output was not marked passed`);
        await ex.locator("button", { hasText: "Run it" }).click();
        await ex.locator(".sb-status:not(:has-text('running'))").waitFor({ timeout: 8000 });
        const lines = await ex.locator(".sb-line:not(.dim)").allTextContents();
        if (await ex.locator(".sb-line.error").count()) fail(l.id, `predict #${id}: code throws: ${lines.join(" | ")}`);
      }
      summary.push(kind);
    }
    for (let n = await walkSteppers(page, l.id); n > 0; n--) summary.push("stepper");
    for (const rc of await page.locator('section.block[data-block="recall"]').all()) {
      await rc.locator("button", { hasText: "Show answer" }).click();
      await rc.locator("button", { hasText: "Good" }).click();
      summary.push("recall");
    }
    const unpassed = await page.locator('.lesson-outline li[data-block-id]').evaluateAll(lis => lis
      .filter(li => document.getElementById(li.dataset.blockId)?.dataset.block === "exercise" && !li.querySelector(".mark.passed"))
      .map(li => li.dataset.blockId));
    if (unpassed.length) fail(l.id, `outline marks not passed after solving: ${unpassed.join(", ")}`);
    if (await checkPlots(page, l.id)) summary.push("plot");
    const diagrams = await page.locator('section.block[data-block="diagram"] svg').count();
    if (diagrams) summary.push(`diagram×${diagrams}`);
    console.log(`${l.id} ok${summary.length ? " — " + summary.join(", ") : ""}`);
  });
}

// --- resume offer and phone width (fresh contexts, seeded position)
const emptyStore = (extra = {}) => ({ version: 3, lessons: extra, blocks: {}, cards: {} });
for (const l of lessons) {
  const ids = blockIds[l.id];
  if (!ids || ids.length < 5) { fail(l.id, `resume check needs at least 5 blocks, found ${ids?.length ?? 0}`); continue; }
  const M = ids.length;
  const c = await portalCtx({ seed: emptyStore({ [l.id]: { read: null, opened: earlier, counts: {}, at: ids[4] } }) });
  await inPortal(c, l.path, async (page) => {
    const resume = page.locator(".resume");
    if (!(await resume.isVisible())) { fail(l.id, "resume offer not visible with a saved position and no hash"); return; }
    const text = (await resume.textContent()).replace(/\s+/g, " ");
    if (!text.includes("Continue at block 5")) fail(l.id, `resume text "${text}" lacks "Continue at block 5"`);
    await resume.locator("button", { hasText: "Jump" }).click();
    await expectPos(page, l.id, "resume Jump", "Block 5 of " + M);
  });
  await inPortal(c, `${l.path}#${ids[2]}`, async (page) => {
    if (await page.locator(".resume").isVisible()) fail(l.id, "resume offer shown although the URL has a #hash");
    await expectPos(page, l.id, "load with #hash", "Block 3 of " + M);
    const cur = await page.locator('.lesson-outline li[aria-current="location"]').evaluateAll(els => els.map(e => e.dataset.blockId));
    if (cur.length !== 1 || cur[0] !== ids[2]) fail(l.id, `with #hash outline aria-current is ${JSON.stringify(cur)}, expected [${ids[2]}]`);
    const gap = await page.evaluate(id => document.getElementById(id).getBoundingClientRect().top - document.querySelector(".lesson-bar").getBoundingClientRect().bottom, ids[2]);
    if (gap < 0) fail(l.id, `with #hash the target block starts ${-gap}px under the .lesson-bar`);
  });
  await c.close();
}
if (lessons.length) console.log(`resume: ${lessons.length} lessons`);
if (lessons.length) {
  const first = lessons[0];
  for (const theme of ["light", "dark"]) {
    const c = await portalCtx({ theme, viewport: { width: 390, height: 844 } });
    await inPortal(c, first.path, async (page) => {
      const w = await page.evaluate(() => document.documentElement.scrollWidth);
      if (w > 390) fail(`${first.id} [390px ${theme}]`, `scrollWidth ${w} > 390`);
      if (await page.locator(".lesson-outline details").evaluate(d => d.open)) fail(`${first.id} [390px ${theme}]`, "outline details is open");
      if (!(await page.locator(".lesson-bar").isVisible())) fail(`${first.id} [390px ${theme}]`, ".lesson-bar not visible");
    });
    await c.close();
  }
  console.log("phone: lesson at 390px, light and dark");
}

await browser.close();
console.log(failures.length ? `\n${failures.length} failures` : "\nsmoke: all good");
process.exit(failures.length ? 1 : 0);
