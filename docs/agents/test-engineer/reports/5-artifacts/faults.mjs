// Seeds the educator's 8 faults one at a time into the final concepts.json and counts errors per fault.
import { readFileSync } from "node:fs";
import { checkConcepts } from "../clone/scripts/lib/concepts.mjs";
import { lessonFacts } from "../clone/scripts/build.mjs";
import { allLessons, CURRICULUM } from "../clone/assets/manifest.js";
const lessons = allLessons();
const facts = Object.fromEntries(lessons.map(l => [l.id, lessonFacts(readFileSync("clone/" + l.src, "utf8"), l.id)]));
const base = readFileSync(process.argv[2], "utf8");
const run = (m) => { const t = performance.now(); const r = checkConcepts(m, lessons, CURRICULUM.topics.map(t => t.id), facts); return { ...r, ms: performance.now() - t }; };
const g = (m, id) => m.concepts.find(c => c.id === id);
const w = (c, lesson) => c.taught.find(t => t.lesson === lesson && !t.planned);
const faults = {
  "cycle": m => g(m, "dsa.op-counting").prerequisites.push("dsa.big-o-classes"),
  "unknown prerequisite": m => g(m, "dsa.big-o-classes").prerequisites.push("dsa.nope"),
  "missing block": m => w(g(m, "dsa.loop-invariant"), "d1b").blocks.push("d1b-99"),
  "concept block used as check": m => w(g(m, "dsa.loop-invariant"), "d1b").checks.push("d1b-01"),
  "out of order": m => g(m, "dsa.op-counting").prerequisites.push("dsa.loop-invariant"),
  "missing planned": m => { const t = g(m, "dsa.js-builtin-costs").taught.find(t => t.planned); delete t.planned; },
  "unknown prefix": m => m.concepts.push({ ...structuredClone(g(m, "dsa.space-complexity")), id: "stats.space" }),
  "duplicate": m => m.concepts.push(structuredClone(g(m, "dsa.space-complexity"))),
};
const clean = run(JSON.parse(base));
console.log(`clean: ${clean.problems.filter(p => p.level === "error").length} errors, ${clean.problems.filter(p => p.level === "warn").length} warnings, ${clean.ms.toFixed(1)} ms`);
for (const [name, f] of Object.entries(faults)) {
  const m = JSON.parse(base); f(m);
  const e = run(m).problems.filter(p => p.level === "error");
  console.log(`${e.length === 1 ? "ok " : "!! "} ${name}: ${e.length} error(s)${e.map(x => "\n      " + x.msg).join("")}`);
}
