// How the tutor and a learning path (#11) would read concepts.json + progress.json. Prototype.
import { readFileSync } from "node:fs";
const map = JSON.parse(readFileSync(process.argv[2], "utf8"));
const byId = new Map(map.concepts.map(c => [c.id, c]));

// A fake progress export (shape of progress.js v3: blocks[id].passed, cards[key].lastGrade).
const progress = { blocks: { "d1a-08": { passed: true }, "d1a-09": { passed: true }, "d1a-13": { passed: true }, "d1a-12": { passed: true },
  "d1b-09": { passed: false, attempts: 3 }, "d1b-17": { passed: true }, "d1b-13": { passed: false, attempts: 1 } },
  cards: { "d1a-16#0": { lastGrade: "good" }, "d1b-15#0": { lastGrade: "again" } } };

const ok = (k) => k.includes("#") ? progress.cards[k]?.lastGrade === "good" : progress.blocks[k]?.passed === true;
const checks = (c) => (c.taught || []).flatMap(t => t.checks || []);
const mastery = (c) => { if (c.status === "assumed") return 1; const k = checks(c); return k.length ? k.filter(ok).length / k.length : 0; };

// 1. Tutor: learner failed d1b-09. Which concepts and which misconception does it probe? Which prerequisite is weak?
const failed = "d1b-09";
console.log(`1. failed ${failed}:`);
for (const c of byId.values()) {
  const inChecks = checks(c).includes(failed);
  const mis = (c.misconceptions || []).filter(m => (m.probes || []).includes(failed));
  if (!inChecks && !mis.length) continue;
  console.log(`   concept ${c.id} (mastery ${mastery(c).toFixed(2)})`);
  for (const m of mis) console.log(`   likely misconception ${c.id}/${m.id}: "${m.belief}" -> ${m.fix}`);
  for (const r of c.prerequisites) console.log(`   prerequisite ${r}: mastery ${mastery(byId.get(r)).toFixed(2)}`);
}

// 2. Next step: the frontier = not mastered, every prerequisite mastered, taught in a written lesson.
const M = 0.8, mastered = (id) => mastery(byId.get(id)) >= M;
const frontier = [...byId.values()].filter(c => !mastered(c.id) && c.prerequisites.every(mastered) && c.taught.some(t => !t.planned));
console.log("2. frontier:", frontier.map(c => c.id).join(", "));

// 3. Path (#11): goal concept -> prerequisite closure minus mastered, in topological order, each with where it is taught.
const goal = process.argv[3] || "dsa.read-write-pointer";
const seen = new Set(), path = [];
const walk = (id) => { if (seen.has(id)) return; seen.add(id); byId.get(id).prerequisites.forEach(walk); if (!mastered(id)) path.push(id); };
walk(goal);
console.log(`3. path to ${goal}:`);
for (const id of path) for (const t of byId.get(id).taught) console.log(`   ${id} [${t.level}] ${t.lesson} ${t.planned ? "(planned)" : (t.blocks || []).join(" ") + " | check " + (t.checks || []).join(" ")}`);
