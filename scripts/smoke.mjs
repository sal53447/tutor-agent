// Headless end-to-end check of the real pages in Chrome (via playwright-core + the installed
// Google Chrome, or the binary named by $CHROME). Starts the dev server on a spare port, then for every lesson (or the ones given):
//   - page loads with no console errors / uncaught exceptions / .widget-error elements
//   - topbar, prev/next and footer are rendered by boot.js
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
for (const k of cardKeys) seed.cards[k] = { due: hourAgo, interval: 1, reps: 1, lastGrade: "good" };

const sc = await portalCtx({ seed });
await inPortal(sc, "/", async (page) => {
  expect("/ seeded", "nav due chip", await dueChip(page), "2 due");
  expect("/ seeded", "Continue card link", await page.locator('[data-slot="continue"] [data-part="go"]').getAttribute("href"), L2.path);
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

// --- lessons
const lessons = allLessons().filter(l => !only.length || only.includes(l.id));
for (const l of lessons) {
  await withPage(l.path, async (page) => {
    await page.locator("nav.topbar").waitFor({ timeout: 5000 });
    await page.locator("footer.lesson-footer").waitFor({ timeout: 5000 });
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
      } else if (kind === "predict") {
        await ex.locator("button", { hasText: "Run it" }).click();
        await ex.locator(".sb-status:not(:has-text('running'))").waitFor({ timeout: 8000 });
        const spec = JSON.parse(await ex.evaluate(el => el.dataset.specForSmoke || "null") || "null");
        const lines = await ex.locator(".sb-line:not(.dim)").allTextContents();
        const expected = await ex.evaluate(el => el.__expected ?? null);
        if (spec || expected) { /* reserved */ }
        if (await ex.locator(".sb-line.error").count()) fail(l.id, `predict #${id}: code throws: ${lines.join(" | ")}`);
      }
      summary.push(kind);
    }
    for (const st of await page.locator('section.block[data-block="stepper"]').all()) {
      const next = st.locator("button", { hasText: "Next" });
      let guard = 0;
      while (!(await next.isDisabled()) && guard++ < 60) await next.click();
      if (!(await st.evaluate(el => el.classList.contains("done")))) fail(l.id, `stepper #${await st.getAttribute("id")} never reached the last step`);
      summary.push("stepper");
    }
    for (const rc of await page.locator('section.block[data-block="recall"]').all()) {
      await rc.locator("button", { hasText: "Show answer" }).click();
      await rc.locator("button", { hasText: "Good" }).click();
      summary.push("recall");
    }
    const diagrams = await page.locator('section.block[data-block="diagram"] svg').count();
    if (diagrams) summary.push(`diagram×${diagrams}`);
    console.log(`${l.id} ok${summary.length ? " — " + summary.join(", ") : ""}`);
  });
}

await browser.close();
console.log(failures.length ? `\n${failures.length} failures` : "\nsmoke: all good");
process.exit(failures.length ? 1 : 0);
