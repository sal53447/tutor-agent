// Records every stepper's .st-stage innerHTML at every step, to prove a refactor leaves the output byte-identical.
//   node tests/tools/stepper-snapshot.mjs --write [ids…]   save tests/fixtures/stepper-baseline.json
//   node tests/tools/stepper-snapshot.mjs --check [ids…]   compare; exit 1 on any difference
// CHROME=<path> picks the Chromium binary.
import { spawn, execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const root = path.resolve(import.meta.dirname, "..", "..");
const BASELINE = path.join(root, "tests", "fixtures", "stepper-baseline.json");
const args = process.argv.slice(2);
const mode = args.includes("--write") ? "write" : args.includes("--check") ? "check" : null;
if (!mode) { console.error("usage: stepper-snapshot.mjs [--write|--check] [ids…]"); process.exit(2); }
const only = args.filter(a => !a.startsWith("--"));

execFileSync(process.execPath, [path.join(root, "scripts", "build.mjs")], { cwd: root, stdio: "ignore" });
const { allLessons } = await import(pathToFileURL(path.join(root, "assets", "manifest.js")));

const PORT = await new Promise((resolve) => { const srv = net.createServer(); srv.listen(0, () => { const p = srv.address().port; srv.close(() => resolve(p)); }); });
const BASE = `http://localhost:${PORT}`;
const server = spawn(process.execPath, [path.join(root, "scripts", "dev.mjs")], { env: { ...process.env, PORT: String(PORT) }, stdio: "ignore" });
process.on("exit", () => server.kill());
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => process.exit(130));
await new Promise(r => setTimeout(r, 400));

const browser = await chromium.launch(process.env.CHROME
  ? { executablePath: process.env.CHROME, headless: true }
  : { channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } });
ctx.setDefaultTimeout(8000);

const snap = {};
for (const lesson of allLessons().filter(l => !only.length || only.includes(l.id))) {
  const page = await ctx.newPage();
  await page.goto(BASE + lesson.path, { waitUntil: "networkidle" });
  const blocks = page.locator('section[data-block="stepper"]');
  const count = await blocks.count();
  for (let b = 0; b < count; b++) {
    const block = blocks.nth(b);
    const id = await block.getAttribute("id");
    const stage = block.locator(".st-stage");
    const next = block.locator("button.primary");
    const frames = [await stage.innerHTML()];
    while (!(await next.isDisabled())) {
      await next.click();
      frames.push(await stage.innerHTML());
    }
    snap[id] = frames;
  }
  await page.close();
}
await browser.close();
server.kill();

if (mode === "write") {
  await writeFile(BASELINE, JSON.stringify(snap, null, 1) + "\n");
  console.log(`stepper-snapshot: wrote ${Object.keys(snap).length} steppers (${Object.values(snap).reduce((t, f) => t + f.length, 0)} frames)`);
} else {
  const base = JSON.parse(await readFile(BASELINE, "utf8"));
  const bad = [];
  const ids = new Set([...Object.keys(base).filter(k => !only.length || Object.hasOwn(snap, k)), ...Object.keys(snap)]);
  for (const id of ids) {
    if (!base[id]) { bad.push(`${id}: not in baseline`); continue; }
    if (!snap[id]) { bad.push(`${id}: missing now`); continue; }
    const n = Math.max(base[id].length, snap[id].length);
    for (let i = 0; i < n; i++) if (base[id][i] !== snap[id][i]) bad.push(`${id}: step ${i + 1} differs`);
  }
  if (bad.length) { console.log(bad.join("\n")); process.exit(1); }
  console.log(`stepper-snapshot: ${ids.size} steppers unchanged`);
}
