// Renders lesson sources (src/**/*.md, the content format) into lesson pages (content/**/*.html,
// the page contract). Content creators write only the .md; this script is the only thing that
// writes HTML. Format spec: .claude/skills/content-format/SKILL.md.
//
//   npm run build                  every lesson in the manifest, plus the portal pages (scripts/portal.mjs)
//   npm run build -- d1b           only those lesson ids (the portal pages are always rebuilt)
//   npm run build -- --watch       rebuild on change (used by npm run dev)
//
// Source errors (unknown block, bad JSON, missing fence) are reported as src/…md:line and exit 1.

import { mkdir, readFile, writeFile, readdir, rm } from "node:fs/promises";
import { watch } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Marked } from "marked";
import YAML from "yaml";
import katex from "katex";
import { esc, escAttr, jsonScript } from "./lib/escape.mjs";
import { writePortal, renderNav, renderCrumbs } from "./portal.mjs";
import { STEPPER_KINDS, stepperErrors } from "../assets/runtime/stepper-spec.js";
import { plotSpecErrors, compilePlot, plotEvalErrors } from "../assets/runtime/plot-spec.js";

const root = path.resolve(import.meta.dirname, "..");
const manifestURL = pathToFileURL(path.join(root, "assets", "manifest.js"));

export const BLOCK_TYPES = ["concept", "bridge", "diagram", "stepper", "playground", "exercise", "review", "recall", "plot"];
const CALLOUT_TAGS = { py: "Python", warn: "Gotcha", good: "Do", bad: "Don't", review: "Review" };
const DEFAULT_TAGS = { bridge: "Python bridge", review: "Code review", diagram: "Mechanism", stepper: "Step through", playground: "Try it", exercise: "Exercise", recall: "Recall", plot: "Explore" };
const LANG_ALIAS = { js: "javascript", ts: "typescript", py: "python", sh: "bash", "": "none" };
const RUN_LANGS = ["js", "ts", "jsx", "tsx"];


export const KATEX_CSS = "/assets/vendor/katex/katex.min.css";
const KATEX_OPTS = { throwOnError: true, strict: "error", output: "htmlAndMathml" };

// Set by every successful math render; renderLesson resets it per page and adds the stylesheet only if set.
let mathUsed = false;
class MathError extends Error {
  constructor(msg, tex) { super(msg); this.tex = tex; }
}
function renderTex(tex, displayMode) {
  try {
    const html = katex.renderToString(tex, { ...KATEX_OPTS, displayMode });
    mathUsed = true;
    return html;
  } catch (e) {
    if (e instanceof katex.ParseError) throw new MathError(e.message, tex);
    throw e;
  }
}

// `$$` on its own line opens and closes display math; `$…$` is inline with the Pandoc rule: the
// opening $ is not followed by whitespace or $, the closing $ is not preceded by whitespace or a
// backslash and not followed by a digit (so "$5 and $10" stays text). `\$` is a literal dollar.
const mathExtensions = [
  {
    name: "mathBlock",
    level: "block",
    start: (src) => src.match(/^\$\$[ \t]*$/m)?.index,
    tokenizer(src) {
      const m = /^\$\$[ \t]*\n([\s\S]*?)\n\$\$[ \t]*(?:\n|$)/.exec(src);
      if (m) return { type: "mathBlock", raw: m[0], text: m[1] };
    },
    renderer: (t) => `<div class="math-display">${renderTex(t.text, true)}</div>\n`,
  },
  {
    name: "mathInline",
    level: "inline",
    start: (src) => src.indexOf("$"),
    tokenizer(src) {
      const m = /^\$(?![\s$])((?:\\.|[^$\\\n])*?(?<![\s\\])|[^\s$\\])\$(?!\d)/.exec(src);
      if (m) return { type: "mathInline", raw: m[0], text: m[1] };
    },
    renderer: (t) => renderTex(t.text, false),
  },
];

const md = new Marked({
  gfm: true,
  extensions: mathExtensions,
  renderer: {
    code({ text, lang }) {
      const l = (lang || "").split(/\s+/)[0];
      return `<pre><code class="language-${LANG_ALIAS[l] ?? l}">${esc(text)}</code></pre>\n`;
    },
  },
});

class SourceError extends Error {
  constructor(line, msg) { super(msg); this.line = line; }
}

// --- Markdown with callouts: a blockquote whose first line is `> [!warn] Optional tag` becomes
// <div class="callout warn"><div class="tag">…</div>…</div>.
export function renderMarkdown(src) {
  const lines = src.split("\n");
  const out = [];
  let fence = null;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const f = /^(`{3,}|~{3,})/.exec(l);
    if (f) { if (!fence) fence = f[1]; else if (l.startsWith(fence)) fence = null; out.push(l); continue; }
    const m = !fence && /^>\s*\[!(\w+)\]\s*(.*)$/.exec(l);
    if (!m) { out.push(l); continue; }
    const kind = m[1];
    if (!CALLOUT_TAGS[kind]) throw new SourceError(i + 1, `unknown callout [!${kind}] (allowed: ${Object.keys(CALLOUT_TAGS).join(", ")})`);
    const inner = [];
    while (i + 1 < lines.length && /^>/.test(lines[i + 1])) inner.push(lines[++i].replace(/^> ?/, ""));
    out.push("", `<div class="callout ${kind}">\n<div class="tag">${esc(m[2] || CALLOUT_TAGS[kind])}</div>\n${md.parse(inner.join("\n"))}</div>`, "");
  }
  return md.parse(out.join("\n"));
}
const inline = (s) => md.parseInline(s.trim());
// Frontmatter goals land on portal pages that carry no KaTeX CSS, so they are rendered without math.
const mdNoMath = new Marked({ gfm: true });
const inlineNoMath = (s) => mdNoMath.parseInline(s.trim());

// --- Source → blocks
export function parseSource(text) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  let meta = {}, i = 0;
  if (lines[0] === "---") {
    const end = lines.indexOf("---", 1);
    if (end < 0) throw new SourceError(1, "frontmatter not closed with ---");
    meta = YAML.parse(lines.slice(1, end).join("\n")) || {};
    i = end + 1;
  }
  const blocks = [];
  for (; i < lines.length; i++) {
    const l = lines[i];
    if (!l.trim() || /^<!--.*-->\s*$/.test(l)) continue;
    const open = /^:::\s*(\w+)\s+#(\d{2,})\s*(.*)$/.exec(l);
    if (!open) throw new SourceError(i + 1, `text outside a block — every line belongs inside "::: <type> #NN … :::"`);
    const [, type, num, rest] = open;
    if (!BLOCK_TYPES.includes(type)) throw new SourceError(i + 1, `unknown block type "${type}" (allowed: ${BLOCK_TYPES.join(", ")})`);
    const attrs = Object.fromEntries([...rest.matchAll(/(\w+)=("[^"]*"|\S+)/g)].map(([, k, v]) => [k, v.replace(/^"|"$/g, "")]));
    const body = [];
    let fence = null, closed = false;
    const startLine = i + 1;
    for (i++; i < lines.length; i++) {
      const b = lines[i];
      const f = /^(`{3,}|~{3,})/.exec(b);
      if (f) { if (!fence) fence = f[1]; else if (b.startsWith(fence) && !b.slice(fence.length).trim()) fence = null; }
      else if (!fence && /^:::\s*$/.test(b)) { closed = true; break; }
      body.push(b);
    }
    if (!closed) throw new SourceError(startLine, `block #${num} is never closed with ":::"`);
    blocks.push({ type, num, attrs, body: body.join("\n"), line: startLine });
  }
  return { meta, blocks };
}

// Pull fenced sections out of a block body. Returns the remaining markdown plus the fences,
// each { info: ["js", "solution"], text, line }.
function splitFences(body) {
  const lines = body.split("\n");
  const rest = [], fences = [];
  for (let i = 0; i < lines.length; i++) {
    const f = /^(`{3,}|~{3,})\s*(.*)$/.exec(lines[i]);
    if (!f) { rest.push(lines[i]); continue; }
    const content = [];
    for (i++; i < lines.length && !(lines[i].startsWith(f[1]) && !lines[i].slice(f[1].length).trim()); i++) content.push(lines[i]);
    fences.push({ info: f[2].trim().split(/\s+/).filter(Boolean), text: content.join("\n") });
  }
  return { rest: rest.join("\n"), fences };
}
const role = (f) => f.info[1] || (["output", "hint", "explain", "json"].includes(f.info[0]) ? f.info[0] : "code");

function renderBlock(b, lessonId, pos) {
  try { return renderBlockBody(b, lessonId, pos); }
  catch (e) {
    if (e instanceof MathError) throw new SourceError(b.line, `#${b.num} ${b.type}: math: ${e.message} in "${e.tex.slice(0, 40)}"`);
    throw e;
  }
}

function renderBlockBody(b, lessonId, pos = { n: 1, k: 1 }) {
  const id = `${lessonId}-${b.num}`;
  const fail = (msg) => { throw new SourceError(b.line, `#${b.num} ${b.type}: ${msg}`); };
  if (b.attrs.title === "") fail("title= is empty");
  // Label row (replaces the old .tag): "Block N · label" and a chips slot; then the block's own heading.
  const heading = b.type === "exercise" ? `<h3 class="block-title">Practice ${pos.k}: ${blockName(b)}</h3>\n`
    : b.attrs.title ? `<h3 class="block-title">${blockName(b)}</h3>\n` : "";
  const tag = `<div class="block-label"><span class="block-label-text">Block ${pos.n} · ${esc(b.attrs.tag || DEFAULT_TAGS[b.type] || "")}</span><span class="block-chips"></span></div>\n` + heading;
  const attrs = { "data-block": b.type, id };
  let inner = "";

  if (["concept", "bridge", "review"].includes(b.type)) {
    inner = (b.type === "concept" ? "" : tag) + renderMarkdown(b.body);
  } else {
    const { rest, fences } = splitFences(b.body);
    const pick = (r) => fences.filter(f => role(f) === r);
    const one = (r, required) => { const fs = pick(r); if (fs.length > 1) fail(`more than one \`${r}\` fence`); if (required && !fs.length) fail(`needs a \`${r}\` fence`); return fs[0]; };
    const json = (f) => { try { return JSON.parse(f.text); } catch (e) { fail(`invalid JSON: ${e.message}`); } };
    const codeOf = (f) => `<pre><code class="language-${LANG_ALIAS[f.info[0]] ?? f.info[0]}">${esc(f.text)}</code></pre>\n`;
    const script = (o) => `<script type="application/json">${jsonScript(o, 1)}</script>\n`;
    const prose = rest.trim() ? renderMarkdown(rest) : "";

    switch (b.type) {
      case "diagram": {
        inner = tag + script(json(one("json", true)));
        if (rest.trim()) inner += `<p class="caption">${inline(rest)}</p>\n`;
        break;
      }
      case "plot": {
        const spec = json(one("json", true));
        const [bad] = plotSpecErrors(spec);
        if (bad) fail(bad);
        let compiled;
        try { compiled = compilePlot(spec); } catch (e) { fail(e.message); }
        const [evalBad] = plotEvalErrors(spec, compiled);
        if (evalBad) fail(evalBad);
        inner = tag + (rest.trim() ? `<p class="caption">${inline(rest)}</p>\n` : "") + script(spec);
        break;
      }
      case "stepper": {
        const kind = b.attrs.kind || "queue";
        if (!STEPPER_KINDS.includes(kind)) fail(`kind must be one of ${STEPPER_KINDS.join("|")}`);
        attrs["data-kind"] = kind;
        const spec = json(one("json", true));
        let bad;
        try { bad = stepperErrors(kind, spec).find(e => e.level === "error"); } catch (e) { fail(`invalid spec: ${e.message}`); }
        if (bad) fail(`${bad.step ? `step ${bad.step}` : "spec"}: ${bad.msg}`);
        inner = tag + prose + script(spec);
        break;
      }
      case "playground": {
        const code = one("code", true);
        if (!RUN_LANGS.includes(code.info[0])) fail(`code fence language must be one of ${RUN_LANGS.join("|")}`);
        attrs["data-lang"] = code.info[0];
        if (b.attrs.mode) attrs["data-mode"] = b.attrs.mode;
        const out = one("output");
        inner = tag + prose + codeOf(code) + (out ? `<output>${esc(out.text)}</output>\n` : "");
        break;
      }
      case "exercise": {
        const kind = b.attrs.kind;
        attrs["data-kind"] = kind;
        const hints = pick("hint").map(f => inline(f.text));
        const explain = one("explain");
        const spec = {};
        if (hints.length) spec.hints = hints;
        if (explain) spec.explain = renderMarkdown(explain.text);
        let codeHtml = "";
        if (kind === "mcq") {
          // Options are a task list in the prose: "- [ ] wrong", "- [x] right".
          const options = [], answer = [];
          const kept = rest.split("\n").filter(l => {
            const m = /^\s*[-*]\s+\[( |x|X)\]\s+(.*)$/.exec(l);
            if (!m) return true;
            if (m[1] !== " ") answer.push(options.length);
            options.push(inline(m[2]));
            return false;
          });
          if (options.length < 2) fail("mcq needs ≥2 options as a task list (- [ ] / - [x])");
          if (!answer.length) fail("mcq needs at least one - [x] option");
          Object.assign(spec, { options, answer: answer.length === 1 ? answer[0] : answer });
          inner = tag + renderMarkdown(kept.join("\n")) + script(spec);
          break;
        }
        const code = one("code", true);
        if (!RUN_LANGS.includes(code.info[0])) fail(`code fence language must be one of ${RUN_LANGS.join("|")}`);
        attrs["data-lang"] = code.info[0];
        if (b.attrs.mode) attrs["data-mode"] = b.attrs.mode;
        codeHtml = codeOf(code);
        if (kind === "predict") {
          spec.expected = one("output", true).text;
        } else if (kind === "fix" || kind === "complete") {
          spec.tests = one("tests", true).text;
          spec.solution = one("solution", true).text;
        } else fail(`kind=${kind} — must be predict | fix | complete | mcq`);
        inner = tag + prose + codeHtml + script(spec);
        break;
      }
      case "recall": {
        // Each card: "### question" followed by the answer.
        const cards = [];
        let cur = null;
        for (const l of b.body.split("\n")) {
          const q = /^###\s+(.*)$/.exec(l);
          if (q) { cur = { q: q[1], a: [] }; cards.push(cur); }
          else if (cur) cur.a.push(l);
          else if (l.trim()) fail("text before the first ### question");
        }
        if (!cards.length) fail("no cards — each card is a ### question followed by its answer");
        inner = tag + "<dl>\n" + cards.map(c => `<dt>${inline(c.q)}</dt>\n<dd>${renderMarkdown(c.a.join("\n")).trim()}</dd>`).join("\n") + "\n</dl>\n";
        break;
      }
    }
  }
  const attrStr = Object.entries(attrs).map(([k, v]) => `${k}="${escAttr(v)}"`).join(" ");
  return `<section class="block" ${attrStr}>\n${inner}</section>`;
}

const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

function renderGoals(goals) {
  if (!goals.length) return "";
  try { return `<p>After this lesson you can:</p>\n<ul class="lesson-goals">\n${goals.map(g => `<li>${inline(String(g))}</li>`).join("\n")}\n</ul>\n`; }
  catch (e) {
    if (e instanceof MathError) throw new SourceError(1, `goals: math: ${e.message} in "${e.tex.slice(0, 40)}"`);
    throw e;
  }
}

/** ctx (null for fixtures and unit tests, which get no site nav, breadcrumb links or pager):
 *  { site: {title}, course: {title,url}, module: {title,url}, index (1-based in module), count, prev, next, cardKeys: {lessonId: [...]} } */
export function renderLesson(text, lesson, ctx = null) {
  const { meta, blocks } = parseSource(text);
  if (meta.id !== lesson.id) throw new SourceError(1, `frontmatter id "${meta.id}" ≠ manifest id "${lesson.id}"`);
  const seen = new Set();
  for (const b of blocks) { if (seen.has(b.num)) throw new SourceError(b.line, `duplicate block #${b.num}`); seen.add(b.num); }
  const title = meta.title || lesson.title;
  mathUsed = false;
  let k = 0;
  const body = blocks.map((b, i) => renderBlock(b, lesson.id, { n: i + 1, k: b.type === "exercise" ? ++k : 0 })).join("\n\n");
  const goals = renderGoals(Array.isArray(meta.goals) ? meta.goals : []);
  const katexLink = mathUsed ? `<link rel="stylesheet" href="${KATEX_CSS}">\n` : "";
  const outline = lessonOutline(blocks, lesson.id);
  const M = outline.length;

  const metaParts = [];
  if (ctx) metaParts.push(`Lesson ${ctx.index} of ${ctx.count}`);
  if (lesson.minutes) metaParts.push(`about ${lesson.minutes} min`);
  if (k) metaParts.push(`<span data-part="exercises">${plural(k, "exercise")}</span>`);
  const trail = ctx
    ? [{ label: "Courses", href: "/" }, { label: ctx.course.title, href: ctx.course.url }, { label: ctx.module.title, href: ctx.module.url }, { label: title }]
    : [{ label: title }];
  const card = (cls, dir, href, name) => `<a class="${cls}" href="${escAttr(href)}"><span class="dir">${esc(dir)}</span><span class="title">${esc(name)}</span></a>`;
  const pager = ctx ? `<nav class="lesson-pager" aria-label="Lessons">\n`
    + (ctx.prev ? card("pager-prev", "Previous lesson", ctx.prev.path, ctx.prev.title) : card("pager-prev", `Back to ${ctx.module.title}`, ctx.module.url, ctx.module.title)) + "\n"
    + (ctx.next ? card("pager-next", "Next lesson", ctx.next.path, ctx.next.title) : card("pager-next", `Back to ${ctx.module.title}`, ctx.module.url, ctx.module.title))
    + `\n</nav>\n` : "";
  const lessonData = { lessons: ctx ? Object.fromEntries(Object.entries(ctx.cardKeys).map(([id, cardKeys]) => [id, { cardKeys }])) : { [lesson.id]: { cardKeys: lessonFacts(text, lesson.id).cardKeys } },
    outline: outline.map(({ id, n, type, text }) => ({ id, n, type, text })) };
  return `<!DOCTYPE html>
<!-- GENERATED from ${lesson.src} by scripts/build.mjs — edit the source, not this file. -->
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(lesson.id)}. ${esc(title)} · ${esc(lesson.topic.title)}</title>
<link rel="icon" href="/assets/favicon.svg">
<link rel="stylesheet" href="/assets/vendor/prism.css">
<link rel="stylesheet" href="/assets/styles.css">
${katexLink}</head>
<body data-lesson="${escAttr(lesson.id)}" data-level="interactive"${lesson.fixture ? " data-fixture" : ""}>
${ctx ? renderNav(ctx.site, "courses") + "\n" : ""}<div class="lesson-bar">
${renderCrumbs(trail)}
<button type="button" class="bar-prev" aria-label="Previous block">‹</button>
<span data-part="pos" aria-live="polite">${plural(M, "block")}</span>
<button type="button" class="bar-next" aria-label="Next block">›</button>
<div class="p-bar" role="progressbar" aria-label="Reading position"></div>
</div>
<div class="lesson-layout">
<nav class="lesson-outline" aria-label="In this lesson">
<details open>
<summary>In this lesson (${M})</summary>
<ol>
${outline.map(o => `<li data-block-id="${escAttr(o.id)}"><a href="#${escAttr(o.id)}">${o.n} ${o.html}</a><span class="mark"></span></li>`).join("\n")}
</ol>
</details>
</nav>
<article class="lesson">
<header>
<div class="lesson-meta">${metaParts.join(" · ")}</div>
<h1>${esc(title)}</h1>
${goals}<label class="read-tick"><input type="checkbox"> Mark as read</label>
<div class="resume" hidden></div>
</header>

${body}
</article>
</div>
${pager}<script type="application/json" id="lesson-data">${jsonScript(lessonData, 1)}</script>
<script type="module" src="/assets/runtime/boot.js"></script>
</body>
</html>
`;
}

const EXERCISE_NAMES = { predict: "Predict the output", fix: "Fix the code", complete: "Complete the function", mcq: "Pick the answer" };

/** The name of one parsed block as inline HTML (no math): `title=`, else by type (concept: first heading,
 *  exercise: by kind, recall: card count), else `tag=` / the default label. */
export function blockName(b) {
  if (b.attrs.title === "") throw new SourceError(b.line, `#${b.num} ${b.type}: title= is empty`);
  if (b.attrs.title) return inlineNoMath(b.attrs.title);
  if (b.type === "concept") {
    const h = b.body.split("\n").map(l => /^#{2,3}\s+(.*)$/.exec(l)).find(Boolean);
    return h ? inlineNoMath(h[1]) : "Reading";
  }
  if (b.type === "exercise" && EXERCISE_NAMES[b.attrs.kind]) return EXERCISE_NAMES[b.attrs.kind];
  if (b.type === "recall") return `Recall cards (${b.body.split("\n").filter(l => /^###\s+/.test(l)).length})`;
  return inlineNoMath(b.attrs.tag || DEFAULT_TAGS[b.type] || "");
}

const plainText = (html) => html.replace(/<[^>]*>/g, "")
  .replace(/&(lt|gt|quot|amp|#39);/g, (_, e) => ({ lt: "<", gt: ">", quot: '"', amp: "&", "#39": "'" })[e]);

/** One entry per block in reading order: { id, n (1-based), type, html, text }. */
export function lessonOutline(blocks, lessonId) {
  return blocks.map((b, i) => {
    const html = blockName(b);
    return { id: `${lessonId}-${b.num}`, n: i + 1, type: b.type, html, text: plainText(html) };
  });
}

/** What the portal needs to know about a lesson before anyone opens it: frontmatter goals (inline HTML),
 *  block count, exercise blocks (id + kind) and the recall cards (`### ` lines in recall blocks) as progress keys `<blockId>#<i>`. */
export function lessonFacts(text, lessonId) {
  const { meta, blocks } = parseSource(text);
  const cardKeys = blocks.filter(b => b.type === "recall").flatMap(b =>
    Array.from({ length: b.body.split("\n").filter(l => /^###\s+/.test(l)).length }, (_, i) => `${lessonId}-${b.num}#${i}`));
  return {
    goals: (Array.isArray(meta.goals) ? meta.goals : []).map(g => inlineNoMath(String(g))),
    blocks: blocks.length,
    exercises: blocks.filter(b => b.type === "exercise").map(b => ({ id: `${lessonId}-${b.num}`, kind: b.attrs.kind })),
    cards: cardKeys.length,
    cardKeys,
    outline: lessonOutline(blocks, lessonId),
  };
}

export async function build(only = []) {
  const { CURRICULUM, allLessons, courses, neighbours } = await import(manifestURL + "?t=" + Date.now());
  const lessons = allLessons();
  const errors = [];
  // Sources on disk that the manifest doesn't know about are invisible — say so.
  const listed = new Set(lessons.map(l => l.src));
  const srcFiles = [];
  const stack = [path.join(root, "src")];
  while (stack.length) {
    const d = stack.pop();
    for (const e of await readdir(d, { withFileTypes: true }).catch(() => [])) (e.isDirectory() ? stack : srcFiles).push(path.join(d, e.name));
  }
  for (const f of srcFiles) if (f.endsWith(".md") && !listed.has(path.relative(root, f))) errors.push(`${path.relative(root, f)}: not in assets/manifest.js — add it or delete it`);

  // Facts for every lesson on every run (also `build -- <id>`): the portal pages total across all of them.
  const texts = {}, facts = {};
  for (const l of lessons) {
    try { texts[l.id] = await readFile(path.join(root, l.src), "utf8"); }
    catch { errors.push(`${l.src}: missing (lesson ${l.id} is in the manifest)`); continue; }
    try { facts[l.id] = lessonFacts(texts[l.id], l.id); }
    catch (e) {
      if (!(e instanceof SourceError)) throw e;
      errors.push(`${l.src}:${e.line}  ${e.message}`);
    }
  }

  // content/ is fully generated: clear it on a full build so renamed/removed lessons don't linger.
  if (!only.length) await rm(path.join(root, "content"), { recursive: true, force: true });
  let n = 0;
  // A lesson whose source didn't parse has already been reported above.
  const cardKeys = Object.fromEntries(Object.entries(facts).map(([id, f]) => [id, f.cardKeys]));
  const allCourses = courses();
  for (const l of lessons.filter(l => (!only.length || only.includes(l.id)) && facts[l.id])) {
    try {
      const course = allCourses.find(c => c.lessons.some(x => x.id === l.id));
      const module = course.modules.find(m => m.lessons.some(x => x.id === l.id));
      const { prev, next } = neighbours(l.id);
      const ctx = { site: { title: CURRICULUM.title }, course, module, index: module.lessons.findIndex(x => x.id === l.id) + 1,
        count: module.lessons.length, prev, next, cardKeys };
      const html = renderLesson(texts[l.id], l, ctx);
      const out = path.join(root, l.path.slice(1));
      await mkdir(path.dirname(out), { recursive: true });
      await writeFile(out, html);
      n++;
    } catch (e) {
      if (!(e instanceof SourceError)) throw e;
      errors.push(`${l.src}:${e.line}  ${e.message}`);
    }
  }
  const pages = await writePortal(root, courses(), facts, { title: CURRICULUM.title });
  return { built: n, portal: pages.length, errors };
}

/** Test pages (tests/fixtures/pages/*.md) rendered with the real renderLesson into fixtures-out/ (gitignored,
 *  outside content/, not a dot-folder: the dev server refuses those). Not part of build(); smoke calls this. */
export async function buildFixtures() {
  const dir = path.join(root, "tests/fixtures/pages");
  const outDir = path.join(root, "fixtures-out");
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  const errors = [];
  let built = 0;
  const files = (await readdir(dir).catch(() => [])).filter(f => f.endsWith(".md")).sort();
  for (const f of files) {
    const src = `tests/fixtures/pages/${f}`;
    try {
      const text = await readFile(path.join(dir, f), "utf8");
      const { meta } = parseSource(text);
      const lesson = { id: meta.id, title: meta.title, src, topic: { title: "Fixtures" }, fixture: true };
      await writeFile(path.join(outDir, `${meta.id}.html`), renderLesson(text, lesson));
      built++;
    } catch (e) {
      if (!(e instanceof SourceError)) throw e;
      errors.push(`${src}:${e.line}  ${e.message}`);
    }
  }
  return { built, errors };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const only = args.filter(a => !a.startsWith("--"));
  const run = async () => {
    const { built, portal, errors } = await build(only);
    for (const e of errors) console.log("✗ " + e);
    console.log(`build: ${built} lessons rendered, ${portal} portal pages${errors.length ? `, ${errors.length} errors` : ""}`);
    return errors.length;
  };
  const failed = await run();
  if (args.includes("--watch")) {
    let t = null;
    watch(path.join(root, "src"), { recursive: true }, () => { clearTimeout(t); t = setTimeout(run, 100); });
    watch(path.join(root, "assets", "manifest.js"), () => { clearTimeout(t); t = setTimeout(run, 100); });
    console.log("watching src/ …");
  } else process.exit(failed ? 1 : 0);
}
