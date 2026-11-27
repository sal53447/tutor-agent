// Prototype of the concept-map checks proposed for scripts/validate.mjs (card #5).
// usage: node check-concepts.mjs <concepts.json> <repo-root> [extra-lesson=id:topic:section:srcpath ...]
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const [file, root, ...extra] = process.argv.slice(2);
const errors = [], warnings = [];
const err = (m) => errors.push(m), warn = (m) => warnings.push(m);

const { allLessons } = await import(pathToFileURL(join(root, "assets/manifest.js")));
const lessons = allLessons().map(l => ({ id: l.id, topic: l.topic.id, src: join(root, l.src) }));
for (const e of extra) { const [id, topic, src] = e.split(":"); lessons.push({ id, topic, src }); } // lessons still in a build branch
const order = new Map(lessons.map((l, i) => [l.id, i]));

// Block and card ids per lesson, read from the sources (same rule as build.mjs lessonFacts).
const blockType = new Map(); // "d1b-09" -> "exercise"; "d1b-15#3" -> "card"
const assess = new Map();    // lesson -> Set of exercise ids and card keys
for (const l of lessons) {
  if (!existsSync(l.src)) { err(`${l.id}: source missing ${l.src}`); continue; }
  const set = new Set(); assess.set(l.id, set);
  let cur = null, card = 0;
  for (const line of readFileSync(l.src, "utf8").split("\n")) {
    const m = line.match(/^::: (\w+) #(\d+)/);
    if (m) { cur = { type: m[1], id: `${l.id}-${m[2]}` }; card = 0; blockType.set(cur.id, cur.type); if (cur.type === "exercise") set.add(cur.id); continue; }
    if (/^:::\s*$/.test(line)) { cur = null; continue; }
    if (cur?.type === "recall" && /^###\s+/.test(line)) { const k = `${cur.id}#${card++}`; blockType.set(k, "card"); set.add(k); }
  }
}

const map = JSON.parse(readFileSync(file, "utf8"));
if (map.version !== 1) err(`version must be 1`);
const LEVELS = new Set(["intuition", "maths", "implementation"]);
const NS = new Set(lessons.map(l => l.topic));
const ID = /^[a-z][a-z0-9]*\.[a-z0-9]+(-[a-z0-9]+)*$/;
const byId = new Map();
for (const c of map.concepts || []) {
  if (!ID.test(c.id || "")) { err(`bad concept id ${JSON.stringify(c.id)}`); continue; }
  if (byId.has(c.id)) err(`${c.id}: duplicate id`);
  byId.set(c.id, c);
  if (c.status !== "assumed" && !NS.has(c.id.split(".")[0])) err(`${c.id}: prefix is not a manifest course (only "assumed" concepts may use another prefix)`);
  for (const k of ["title", "summary"]) if (!c[k]) err(`${c.id}: missing ${k}`);
}

const isAssess = (id) => ["exercise", "card"].includes(blockType.get(id));
const used = new Set();
for (const c of byId.values()) {
  for (const r of c.prerequisites || []) { if (!byId.has(r)) err(`${c.id}: requires unknown ${r}`); if (r === c.id) err(`${c.id}: requires itself`); }
  const taught = c.taught || [];
  if (c.status === "assumed") { if (taught.length) err(`${c.id}: assumed concepts have no taught entries`); }
  else if (c.status !== undefined) err(`${c.id}: status must be "assumed" or absent`);
  else if (!taught.length) err(`${c.id}: not taught anywhere and not "assumed"`);
  for (const t of taught) {
    const where = `${c.id} @ ${t.lesson}`;
    if (!LEVELS.has(t.level)) err(`${where}: level ${JSON.stringify(t.level)} not in levels`);
    if (t.planned) { if (t.blocks?.length || t.checks?.length) err(`${where}: planned entries list no blocks`); if (order.has(t.lesson)) warn(`${where}: planned, but the lesson exists: still to write?`); continue; }
    if (!order.has(t.lesson)) { err(`${where}: lesson not in manifest (mark it "planned": true?)`); continue; }
    if (!t.blocks?.length) err(`${where}: no teaching blocks`);
    for (const b of t.blocks || []) if (!b.startsWith(t.lesson + "-") || !blockType.has(b) || b.includes("#")) err(`${where}: block ${b} not in ${t.lesson}`);
    for (const b of t.checks || []) { if (!b.startsWith(t.lesson + "-") || !isAssess(b)) err(`${where}: check ${b} is not an exercise or recall card of ${t.lesson}`); used.add(b); }
    if (!t.checks?.length) warn(`${where}: taught but never checked`);
    // Order: every prerequisite is assumed, or taught (not planned) in this lesson or an earlier one.
    for (const r of c.prerequisites || []) {
      const p = byId.get(r); if (!p || p.status === "assumed") continue;
      const first = Math.min(...(p.taught || []).filter(x => !x.planned && order.has(x.lesson)).map(x => order.get(x.lesson)));
      if (!(first <= order.get(t.lesson))) (p.taught || []).some(x => !x.planned) ? err(`${where}: requires ${r}, which is taught later`) : warn(`${where}: requires ${r}, which is only planned`);
    }
  }
  const mids = new Set();
  for (const m of c.misconceptions || []) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(m.id || "") || mids.has(m.id)) err(`${c.id}: bad or duplicate misconception id ${m.id}`);
    mids.add(m.id);
    if (!m.belief || !m.fix) err(`${c.id}/${m.id}: needs belief and fix`);
    for (const p of m.probes || []) { if (!isAssess(p)) err(`${c.id}/${m.id}: probe ${p} is not an exercise or recall card`); used.add(p); }
  }
}

// Cycles (DFS, three colours).
const colour = new Map();
const visit = (id, path) => {
  colour.set(id, 1);
  for (const r of byId.get(id)?.prerequisites || []) {
    if (colour.get(r) === 1) err(`cycle: ${[...path, id, r].slice(path.indexOf(r) >= 0 ? path.indexOf(r) : 0).join(" -> ")}`);
    else if (!colour.get(r) && byId.has(r)) visit(r, [...path, id]);
  }
  colour.set(id, 2);
};
for (const id of byId.keys()) if (!colour.get(id)) visit(id, []);

// Coverage: every written lesson teaches a concept; every exercise and card is claimed by some concept.
const taughtIn = new Set([...byId.values()].flatMap(c => (c.taught || []).filter(t => !t.planned).map(t => t.lesson)));
for (const l of lessons) {
  if (!taughtIn.has(l.id)) warn(`${l.id}: no concept points at this lesson`);
  for (const a of assess.get(l.id) || []) if (!used.has(a)) warn(`${a}: exercise/card not linked to any concept`);
}

for (const w of warnings) console.log("warn ", w);
for (const e of errors) console.log("ERROR", e);
console.log(`${byId.size} concepts, ${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
