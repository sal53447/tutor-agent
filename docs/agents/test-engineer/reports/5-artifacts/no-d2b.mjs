import { readFileSync } from "node:fs";
import { checkConcepts } from "../clone/scripts/lib/concepts.mjs";
import { lessonFacts } from "../clone/scripts/build.mjs";
import { allLessons, CURRICULUM } from "../clone/assets/manifest.js";
const lessons = allLessons().filter(l => l.id !== "d2b");
const facts = Object.fromEntries(lessons.map(l => [l.id, lessonFacts(readFileSync("clone/" + l.src, "utf8"), l.id)]));
const r = checkConcepts(JSON.parse(readFileSync("concepts.json", "utf8")), lessons, CURRICULUM.topics.map(t => t.id), facts);
const e = r.problems.filter(p => p.level === "error");
console.log(`d1a+d1b only: ${e.length} errors, ${r.problems.length - e.length} warnings`);
const byKind = {}; for (const p of e) { const k = p.msg.replace(/^concept \S+ @ /, "").replace(/^d2b: /, ""); byKind[k] = (byKind[k] || 0) + 1; }
console.log(byKind); console.log(r.problems.filter(p => p.level === "warn").map(p => p.msg));
