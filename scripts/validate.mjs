// Validates every rendered lesson page against the page contract (see .claude/skills/site-contract)
// and the manifest. Run `npm run build` first — package.json does that for you.
// Exit code 1 on any error. Warnings don't fail the build.
//
//   npm run validate                      all lessons
//   npm run validate -- content/dsa/foundations/d1b-binary-search.html
//   npm run validate -- --json            machine-readable (for agents)
//
// A lesson declares itself upgraded with <body data-lesson="1f" data-level="interactive">;
// then "no exercise / no recall / no visual" become errors instead of warnings.

import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseSource, lessonFacts } from "./build.mjs";
import { MERGING, STEPPER_KINDS, stepperErrors } from "../assets/runtime/stepper-spec.js";
import { checkConcepts } from "./lib/concepts.mjs";
import { parseHTML, attr, classes, find, findAll, children, text, line, byTag } from "./lib/html.mjs";

const root = path.resolve(import.meta.dirname, "..");
const { CURRICULUM, LEVELS, allLessons, courses, neighbours } = await import(pathToFileURL(path.join(root, "assets", "manifest.js")));

const KATEX_CSS = "/assets/vendor/katex/katex.min.css";
export const BLOCK_TYPES = ["concept", "bridge", "diagram", "stepper", "playground", "exercise", "review", "recall", "plot"];
export const EXERCISE_KINDS = ["predict", "fix", "complete", "mcq"];
export { STEPPER_KINDS };
export const CALLOUT_KINDS = ["py", "warn", "good", "bad", "review"];
export const CODE_LANGS = ["javascript", "typescript", "python", "jsx", "tsx", "bash", "json", "css", "markup", "html", "sql", "yaml", "http", "docker", "nginx", "markdown", "diff", "toml", "ini", "text", "none"];
const LANG_ATTR = ["js", "ts", "jsx", "tsx"];
const MODES = ["worker", "dom", "express"];

const args = process.argv.slice(2);
const json = args.includes("--json");
const only = args.filter(a => !a.startsWith("--")).map(a => path.resolve(a));

const problems = []; // { level: "error"|"warn", file, line, msg }
const err = (file, l, msg) => problems.push({ level: "error", file, line: l, msg });
const warn = (file, l, msg) => problems.push({ level: "warn", file, line: l, msg });

// --- 1. Manifest ↔ disk
const lessons = allLessons();
const ids = new Set();
for (const l of lessons) {
  if (ids.has(l.id)) err("assets/manifest.js", 0, `duplicate lesson id ${l.id}`);
  ids.add(l.id);
}
async function listHtml(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...await listHtml(p));
    else if (e.name.endsWith(".html")) out.push(p);
  }
  return out;
}
const contentDir = path.join(root, "content");
const onDisk = new Set((await stat(contentDir).catch(() => null)) ? await listHtml(contentDir) : []);
for (const n of ["index", "progress", "review"]) { const f = path.join(root, n + ".html"); if (await stat(f).catch(() => null)) onDisk.add(f); } // root portal pages
const expected = new Map(lessons.map(l => [path.join(root, l.path.slice(1)), l]));
// Portal pages are generated from the manifest too: root pages, one per course, one per module.
const portalPages = new Map(); // file -> { name, active, course?, module? }
const abs = (p) => path.join(root, p);
portalPages.set(abs("index.html"), { name: "home", active: "Courses", script: "portal.js" });
portalPages.set(abs("progress.html"), { name: "progress", active: "Progress", script: "portal.js" });
portalPages.set(abs("review.html"), { name: "review", active: "Review", script: "review.js" });
for (const c of courses()) {
  portalPages.set(abs(c.url.slice(1) + "index.html"), { name: "course", active: "Courses", script: "portal.js", course: c });
  for (const m of c.modules) portalPages.set(abs(m.url.slice(1) + "index.html"), { name: "module", active: "Courses", script: "portal.js", course: c, module: m });
}
for (const [file, l] of expected) if (!onDisk.has(file)) err("assets/manifest.js", 0, `lesson ${l.id} listed but file missing: ${path.relative(root, file)}`);
for (const [file] of portalPages) if (!onDisk.has(file)) err("assets/manifest.js", 0, `portal page missing: ${path.relative(root, file)}`);
for (const file of onDisk) if (!expected.has(file) && !portalPages.has(file)) err(path.relative(root, file), 0, "file exists on disk but is not in assets/manifest.js (invisible to the site)");

// Course metadata (the portal pages render these; a gap would show as an empty slot).
const M = (msg) => err("assets/manifest.js", 0, msg);
if (!CURRICULUM.title) M("CURRICULUM.title is empty");
for (const t of CURRICULUM.topics) {
  if (["index", "progress", "review"].includes(t.slug)) M(`course ${t.id}: slug "${t.slug}" collides with a root page`);
  if (!t.pitch) M(`course ${t.id}: missing pitch`);
  if (!LEVELS.includes(t.level)) M(`course ${t.id}: level must be one of ${LEVELS.join(", ")}`);
  if (!Array.isArray(t.outcomes) || !t.outcomes.length) M(`course ${t.id}: outcomes is empty`);
  if (!Array.isArray(t.prerequisites) || !t.prerequisites.length) M(`course ${t.id}: prerequisites is empty`);
  for (const s of t.sections) {
    if (!s.intro) M(`module ${t.id}/${s.slug}: missing intro`);
    for (const l of s.lessons)
      if (!Number.isInteger(l.minutes) || l.minutes <= 0) M(`lesson ${l.id}: minutes must be a positive integer`);
  }
}

// --- 1b. Concept map (assets/concepts.json)
{
  const t0 = performance.now();
  const f = path.join(root, "assets", "concepts.json");
  let map = null;
  try { map = JSON.parse(await readFile(f, "utf8")); }
  catch (e) { err("assets/concepts.json", 0, e.code === "ENOENT" ? "missing" : `invalid JSON: ${e.message}`); }
  if (map) {
    const facts = {};
    for (const l of lessons) { try { facts[l.id] = lessonFacts(await readFile(path.join(root, l.src), "utf8"), l.id); } catch { /* build reports unreadable sources */ } }
    const { problems: cp } = checkConcepts(map, lessons, CURRICULUM.topics.map(t => t.id), facts);
    for (const p of cp) (p.level === "error" ? err : warn)("assets/concepts.json", 0, p.msg);
  }
  if (process.env.CONCEPTS_TIMING) console.error(`concepts check ${(performance.now() - t0).toFixed(2)} ms`);
}

// Lesson pages carry no accent borders (no border-left stripes). Checked once per run.
{
  const css = await readFile(path.join(root, "assets", "styles.css"), "utf8").catch(() => "");
  css.split("\n").forEach((ln, i) => {
    if (/border-left(-width)?\s*:\s*[^;]*[1-9]\d*px/.test(ln)) err("assets/styles.css", i + 1, `border-left stripe (${ln.trim()}) — lesson pages must not use accent borders`);
  });
}

// --- 2. Per-page contract
const relOf = (f) => path.relative(root, f);
const picked = (f) => onDisk.has(f) && (!only.length || only.some(o => f === o || f.startsWith(o + path.sep)));
const targets = [...expected.keys()].filter(picked);
const portalTargets = [...portalPages.keys()].filter(picked);

for (const file of targets) {
  const rel = relOf(file);
  const lesson = expected.get(file);
  const html = await readFile(file, "utf8");
  const doc = parseHTML(html);
  const body = find(doc, n => n.tagName === "body");
  const level = body ? attr(body, "data-level") : null;
  const strict = level === "interactive";
  const E = (n, m) => err(rel, typeof n === "number" ? n : line(n), m);
  const W = (n, m) => warn(rel, typeof n === "number" ? n : line(n), m);

  if (!body) { E(0, "no <body>"); continue; }
  if (attr(body, "data-lesson") !== lesson.id) E(body, `body[data-lesson] is "${attr(body, "data-lesson")}", manifest says "${lesson.id}"`);
  if (level && level !== "interactive" && level !== "migrated") W(body, `unknown data-level "${level}"`);

  // head
  const links = byTag(doc, "link").map(n => attr(n, "href"));
  if (!links.includes("/assets/styles.css")) E(0, 'missing <link rel="stylesheet" href="/assets/styles.css">');
  for (const href of links) if (/^https?:/.test(href || "")) E(0, `external stylesheet ${href} — vendor it under /assets/vendor`);
  // KaTeX stylesheet iff the page has math (visible markup, or inside JSON script text such as MCQ options)
  const hasMath = findAll(body, n => classes(n).includes("katex")).length > 0 ||
    byTag(doc, "script").some(n => attr(n, "type") === "application/json" && /class=\\?"katex/.test(text(n)));
  const hasKatexLink = links.includes(KATEX_CSS);
  if (hasMath && !hasKatexLink) E(0, "page has math but no KaTeX stylesheet link");
  if (!hasMath && hasKatexLink) E(0, "KaTeX stylesheet linked but the page has no math");
  if (!byTag(doc, "title").length) W(0, "missing <title>");

  // scripts: exactly one, the boot module
  const scripts = byTag(doc, "script").filter(s => attr(s, "type") !== "application/json" && attr(s, "type") !== "importmap");
  if (scripts.length !== 1 || attr(scripts[0], "src") !== "/assets/runtime/boot.js" || attr(scripts[0], "type") !== "module")
    E(scripts[0] || 0, 'the page must contain exactly one script: <script type="module" src="/assets/runtime/boot.js">');

  // legacy chrome
  for (const n of findAll(body, n => classes(n).some(c => ["topbar", "lesson-footer", "lesson-id", "mark-done"].includes(c))))
    E(n, `legacy .${classes(n).join(".")} markup — boot.js renders this; remove it`);
  for (const n of findAll(body, n => n.tagName === "details" && classes(n).includes("quiz")))
    E(n, "<details class=\"quiz\"> is retired — use a recall or exercise block");

  // article + header
  const articles = findAll(body, n => n.tagName === "article");
  if (articles.length !== 1 || !classes(articles[0]).includes("lesson")) { E(body, 'need exactly one <article class="lesson">'); continue; }
  const article = articles[0];
  const kids = children(article);
  const header = kids[0];
  if (!header || header.tagName !== "header") E(article, "first child of <article> must be <header> with an <h1>");
  else if (!find(header, n => n.tagName === "h1")) E(header, "<header> needs an <h1>");

  // blocks
  const blocks = [];
  for (const k of kids.slice(1)) {
    if (k.tagName !== "section" || !classes(k).includes("block")) { E(k, `<${k.tagName}> at article top level — every top-level element after <header> must be <section class="block" data-block="…">`); continue; }
    blocks.push(k);
  }
  const seen = new Set();
  const counts = {};
  blocks.forEach((b, i) => {
    const type = attr(b, "data-block");
    const id = attr(b, "id");
    if (!BLOCK_TYPES.includes(type)) E(b, `unknown data-block="${type}" (allowed: ${BLOCK_TYPES.join(", ")})`);
    counts[type] = (counts[type] || 0) + 1;
    if (!id) E(b, "block has no id");
    else {
      if (!new RegExp(`^${lesson.id}-\\d{2,}$`).test(id)) E(b, `block id "${id}" must be "${lesson.id}-NN"`);
      if (seen.has(id)) E(b, `duplicate block id "${id}"`);
      seen.add(id);
    }
    const jsonScripts = children(b).filter(c => c.tagName === "script" && attr(c, "type") === "application/json");
    let spec = null;
    if (jsonScripts.length > 1) E(b, "more than one application/json script in a block");
    if (jsonScripts.length) {
      try { spec = JSON.parse(text(jsonScripts[0])); }
      catch (e) { E(jsonScripts[0], `invalid JSON: ${e.message}`); }
    }
    const pre = children(b).find(c => c.tagName === "pre");
    const lang = attr(b, "data-lang");
    if (lang && !LANG_ATTR.includes(lang)) E(b, `data-lang="${lang}" must be one of ${LANG_ATTR.join("|")}`);
    const mode = attr(b, "data-mode");
    if (mode && !MODES.includes(mode)) E(b, `data-mode="${mode}" must be one of ${MODES.join("|")}`);

    if (type !== "concept") {
      const first = children(b)[0];
      if (!first || first.tagName !== "div" || !classes(first).includes("block-label")) E(b, `${type} block must start with <div class="block-label">`);
    }

    switch (type) {
      case "concept":
        if (!children(b).length) W(b, "empty concept block");
        break;
      case "bridge":
      case "review":
        break;
      case "playground":
        if (!pre) E(b, "playground needs a <pre><code> starter");
        break;
      case "exercise": {
        const kind = attr(b, "data-kind");
        if (!EXERCISE_KINDS.includes(kind)) E(b, `exercise data-kind="${kind}" must be one of ${EXERCISE_KINDS.join("|")}`);
        if (!spec) E(b, "exercise needs an application/json spec");
        else if (kind === "mcq") {
          if (!Array.isArray(spec.options) || spec.options.length < 2) E(b, "mcq needs ≥2 options");
          if (spec.answer == null) E(b, "mcq needs answer");
          else { const ans = [].concat(spec.answer); if (ans.some(a => !Number.isInteger(a) || a < 0 || a >= (spec.options || []).length)) E(b, "mcq answer index out of range"); }
        } else if (kind === "predict") {
          if (!pre) E(b, "predict exercise needs the code in <pre><code>");
          if (typeof spec.expected !== "string") E(b, 'predict needs "expected" string');
        } else {
          if (!pre) E(b, `${kind} exercise needs starter code in <pre><code>`);
          if (typeof spec.tests !== "string" || !/\btest\s*\(/.test(spec.tests)) E(b, `${kind} needs "tests" containing at least one test(...)`);
          if (typeof spec.solution !== "string") E(b, `${kind} needs "solution"`);
          if (!Array.isArray(spec.hints) || !spec.hints.length) W(b, "no hints");
        }
        break;
      }
      case "stepper": {
        const kind = attr(b, "data-kind") || "queue";
        if (!STEPPER_KINDS.includes(kind)) E(b, `stepper data-kind="${kind}" must be one of ${STEPPER_KINDS.join("|")}`);
        if (!spec || !Array.isArray(spec.steps) || spec.steps.length < 2) E(b, "stepper needs ≥2 steps");
        else spec.steps.forEach((s, j) => { if (!s) { if (!MERGING.has(kind)) E(b, `step ${j + 1} has no state`); return; } if (!MERGING.has(kind) && (!s.state || typeof s.state !== "object")) E(b, `step ${j + 1} has no state`); if (!s.label) W(b, `step ${j + 1} has no label`); });
        if (spec && Array.isArray(spec.steps)) for (const { step, level, msg } of stepperErrors(kind, spec)) (level === "error" ? E : W)(b, `${step ? `step ${step}` : "spec"}: ${msg}`);
        break;
      }
      case "diagram": {
        const svg = children(b).find(c => c.tagName === "svg");
        if (!svg && !spec) E(b, "diagram needs a JSON spec or an inline <svg>");
        if (spec) {
          const nodeIds = new Set((spec.nodes || []).map(n => n.id));
          if (nodeIds.size < 2) E(b, "diagram needs ≥2 nodes");
          for (const e of spec.edges || []) if (!nodeIds.has(e.from) || !nodeIds.has(e.to)) E(b, `edge ${e.from}→${e.to} references unknown node`);
        }
        if (!children(b).some(c => classes(c).includes("caption"))) W(b, "diagram has no <p class=\"caption\">");
        break;
      }
      case "plot": {
        const js = children(b).filter(c => c.tagName === "script" && attr(c, "type") === "application/json");
        if (js.length !== 1) E(b, `plot needs exactly one <script type="application/json"> child (found ${js.length})`);
        break;
      }
      case "recall": {
        const dts = findAll(b, n => n.tagName === "dt");
        const dds = findAll(b, n => n.tagName === "dd");
        if (!dts.length || dts.length !== dds.length) E(b, `recall needs matching <dt>/<dd> pairs (found ${dts.length}/${dds.length})`);
        break;
      }
    }
  });

  // lesson frame: site nav, bar, outline, goals, pager, #lesson-data
  const M = blocks.length;
  const navs = findAll(body, n => n.tagName === "nav" && classes(n).includes("site-nav"));
  if (navs.length !== 1) E(body, `need exactly one nav.site-nav (found ${navs.length})`);
  else {
    const cur = findAll(navs[0], n => attr(n, "aria-current") !== null);
    if (cur.length !== 1 || cur[0].tagName !== "a" || text(cur[0]).trim().split(/\s+/)[0] !== "Courses") E(navs[0], 'nav.site-nav needs aria-current only on the Courses link');
  }
  const course = courses().find(c => c.modules.some(m => m.lessons.some(l => l.id === lesson.id)));
  const mod = course?.modules.find(m => m.lessons.some(l => l.id === lesson.id));
  const bars = findAll(body, n => n.tagName === "div" && classes(n).includes("lesson-bar"));
  if (bars.length !== 1) E(body, `need exactly one div.lesson-bar (found ${bars.length})`);
  else {
    const crumb = find(bars[0], n => n.tagName === "nav" && classes(n).includes("crumbs"));
    if (!crumb) E(bars[0], "div.lesson-bar needs a nav.crumbs");
    else {
      const ch = byTag(crumb, "a").map(a => attr(a, "href"));
      for (const want of [course?.url, mod?.url]) if (want && !ch.includes(want)) E(crumb, `nav.crumbs must link ${want}`);
    }
    const pos = find(bars[0], n => attr(n, "data-part") === "pos");
    const wantPos = `${M} block${M === 1 ? "" : "s"}`;
    if (!pos) E(bars[0], 'lesson-bar needs [data-part="pos"]');
    else if (text(pos).trim() !== wantPos) E(pos, `[data-part="pos"] says "${text(pos).trim()}", expected "${wantPos}"`);
  }
  const outlines = findAll(body, n => n.tagName === "nav" && classes(n).includes("lesson-outline"));
  if (outlines.length !== 1) E(body, `need exactly one nav.lesson-outline (found ${outlines.length})`);
  else {
    const hrefs = byTag(outlines[0], "a").map(a => attr(a, "href"));
    const want = blocks.map(b => "#" + attr(b, "id"));
    if (hrefs.length !== M || hrefs.some((h, i) => h !== want[i]))
      E(outlines[0], `nav.lesson-outline must have ${M} links matching the block ids in order (found ${hrefs.length}: ${hrefs.join(" ")})`);
  }
  let goalCount = 0;
  try { const g = parseSource(await readFile(path.join(root, lesson.src), "utf8")).meta.goals; goalCount = Array.isArray(g) ? g.length : 0; }
  catch (e) { E(0, `cannot read goals from ${lesson.src}: ${e.message}`); }
  const goalLists = findAll(header || article, n => n.tagName === "ul" && classes(n).includes("lesson-goals"));
  const goalItems = goalLists.reduce((a, ul) => a + children(ul).filter(c => c.tagName === "li").length, 0);
  if (goalLists.length > 1 || goalItems !== goalCount) E(header || article, `ul.lesson-goals has ${goalItems} items, frontmatter goals has ${goalCount}`);
  const { prev, next } = neighbours(lesson.id);
  for (const [cls, nb] of [["pager-prev", prev], ["pager-next", next]]) {
    const a = findAll(body, n => n.tagName === "a" && classes(n).includes(cls));
    const want = nb ? nb.path : mod?.url;
    if (a.length !== 1) E(body, `need exactly one a.${cls} (found ${a.length})`);
    else if (attr(a[0], "href") !== want) E(a[0], `a.${cls} href is "${attr(a[0], "href")}", expected "${want}"`);
  }
  const ld = find(body, n => n.tagName === "script" && attr(n, "id") === "lesson-data");
  if (!ld) E(body, "missing #lesson-data");
  else { try { JSON.parse(text(ld)); } catch (e) { E(ld, `#lesson-data is not valid JSON: ${e.message}`); } }

  // per-lesson composition
  const need = (type, min, msg) => { if ((counts[type] || 0) < min) (strict ? E : W)(body, msg); };
  need("exercise", 1, "lesson has no exercise block");
  need("recall", 1, "lesson has no recall block");
  if (!(counts.stepper || counts.diagram || counts.plot)) (strict ? E : W)(body, "lesson has no visual (stepper, diagram or plot)");
  if (strict && (counts.exercise || 0) < 3) W(body, "interactive lessons should have ≥3 exercises");
  if (!counts.bridge && !findAll(article, n => classes(n).includes("py")).length) W(body, "no Python bridge anywhere in the lesson");

  // callouts + code + headings inside blocks
  for (const n of findAll(article, n => classes(n).includes("callout"))) {
    const kinds = classes(n).filter(c => c !== "callout");
    if (!kinds.length || kinds.some(k => !CALLOUT_KINDS.includes(k))) E(n, `callout class must be one of ${CALLOUT_KINDS.join("|")} (got "${kinds.join(" ")}")`);
    if (!children(n)[0] || !classes(children(n)[0]).includes("tag")) W(n, 'callout should start with <div class="tag">');
  }
  for (const code of findAll(article, n => n.tagName === "code" && n.parentNode?.tagName === "pre")) {
    const m = /language-([\w-]+)/.exec(attr(code, "class") || "");
    if (!m) W(code, "<pre><code> without language-* class");
    else if (!CODE_LANGS.includes(m[1])) E(code, `unknown code language "${m[1]}"`);
    if (children(code).length) E(code, `unescaped HTML inside <pre><code> (<${children(code)[0].tagName}>) — escape < > & in code`);
  }
  for (const n of findAll(article, n => ["h4", "h5", "h6"].includes(n.tagName))) W(n, `<${n.tagName}> — keep lessons to h2/h3`);
  for (const n of findAll(article, n => n.tagName === "a" && /^\.\.\/|^0\d-/.test(attr(n, "href") || ""))) E(n, `legacy relative lesson link ${attr(n, "href")} — use /content/... paths`);
  for (const n of findAll(article, n => /^(src|href)$/.test("src") && (attr(n, "src") || "").includes("../assets"))) E(n, "../assets path — use /assets");
}

// --- 3. Portal pages
const pageExists = (href) => {
  const clean = href.split(/[?#]/)[0];
  if (!clean.startsWith("/")) return false;
  const p = clean.slice(1);
  return onDisk.has(abs(!p || p.endsWith("/") ? p + "index.html" : p));
};
const PORTAL_SCRIPT = "/assets/runtime/";
/** Text nodes outside <script> and outside any [data-slot] element. */
function* staticText(node, inSlot = false) {
  for (const c of node.childNodes || []) {
    if (c.nodeName === "#text") { if (!inSlot) yield c; }
    else if (c.tagName && c.tagName !== "script" && c.tagName !== "style") yield* staticText(c, inSlot || attr(c, "data-slot") !== null);
  }
}
for (const file of portalTargets) {
  const rel = relOf(file);
  const spec = portalPages.get(file);
  const doc = parseHTML(await readFile(file, "utf8"));
  const body = find(doc, n => n.tagName === "body");
  const E = (n, m) => err(rel, typeof n === "number" ? n : line(n), m);
  if (!body) { E(0, "no <body>"); continue; }
  if (attr(body, "data-page") !== spec.name) E(body, `body[data-page] is "${attr(body, "data-page")}", expected "${spec.name}"`);

  const navs = findAll(body, n => n.tagName === "nav" && classes(n).includes("site-nav"));
  if (navs.length !== 1) E(body, `need exactly one nav.site-nav (found ${navs.length})`);
  else {
    const cur = findAll(navs[0], n => attr(n, "aria-current") === "page");
    if (cur.length !== 1) E(navs[0], `nav.site-nav needs exactly one aria-current="page" (found ${cur.length})`);
    else if (text(cur[0]).trim().split(/\s+/)[0] !== spec.active) E(cur[0], `aria-current should be on ${spec.active}, is on "${text(cur[0]).trim()}"`);
  }

  const crumbs = findAll(body, n => n.tagName === "nav" && classes(n).includes("crumbs"));
  const wantCrumbs = spec.name === "course" || spec.name === "module";
  if (wantCrumbs && crumbs.length !== 1) E(body, `need exactly one nav.crumbs (found ${crumbs.length})`);
  if (!wantCrumbs && crumbs.length) E(crumbs[0], "unexpected nav.crumbs");
  for (const cr of crumbs) for (const a of byTag(cr, "a"))
    if (!pageExists(attr(a, "href") || "")) E(a, `crumb href ${attr(a, "href")} does not resolve to a generated page`);

  const hrefs = new Set(byTag(body, "a").map(a => attr(a, "href")));
  const needLink = (href, what) => { if (!hrefs.has(href)) E(body, `missing link to ${what} ${href}`); };
  if (spec.name === "course") for (const m of spec.course.modules) {
    needLink(m.url, `module ${m.slug}`);
    for (const l of m.lessons) needLink(l.path, `lesson ${l.id}`);
  }
  if (spec.name === "module") for (const l of spec.module.lessons) needLink(l.path, `lesson ${l.id}`);

  const wantSrc = PORTAL_SCRIPT + spec.script;
  const mods = byTag(doc, "script").filter(s => attr(s, "type") === "module");
  if (mods.length !== 1 || attr(mods[0], "src") !== wantSrc) E(mods[0] || 0, `need exactly one <script type="module" src="${wantSrc}">`);

  const pd = find(body, n => n.tagName === "script" && attr(n, "id") === "portal-data");
  if (!pd) E(body, "missing #portal-data");
  else { try { JSON.parse(text(pd)); } catch (e) { E(pd, `#portal-data is not valid JSON: ${e.message}`); } }

  for (const t of staticText(body)) {
    const m = /\b\d+\s*\/\s*\d+\b/.exec(t.value);
    if (m) err(rel, t.sourceCodeLocation?.startLine ?? 0, `progress-style text "${m[0]}" outside a [data-slot] (the runtime owns N / M figures)`);
  }
}

// --- Report
const errors = problems.filter(p => p.level === "error");
const warns = problems.filter(p => p.level === "warn");
if (json) {
  console.log(JSON.stringify({ ok: !errors.length, lessons: targets.length, portalPages: portalTargets.length, errors, warnings: warns }, null, 2));
} else {
  for (const p of problems) console.log(`${p.level === "error" ? "✗" : "△"} ${p.file}${p.line ? ":" + p.line : ""}  ${p.msg}`);
  console.log(`\n${targets.length} lessons, ${portalTargets.length} portal pages checked — ${errors.length} errors, ${warns.length} warnings`);
}
process.exit(errors.length ? 1 : 0);
