import { readFileSync } from "node:fs";
import { parseSource, lessonFacts } from "/home/admin/projects/tutor-agent/scripts/build.mjs";
const text = readFileSync(process.argv[2], "utf8");
const f = lessonFacts(text, "x1");
console.log("build.mjs   blocks:", parseSource(text).blocks.map(b => `x1-${b.num}:${b.type}`), "cards:", f.cardKeys);
// educator regex parser, copied verbatim
const types = new Map(); let cur = null, card = 0;
for (const line of text.split("\n")) {
  const m = line.match(/^::: (\w+) #(\d+)/);
  if (m) { cur = { type: m[1], id: `x1-${m[2]}` }; card = 0; types.set(cur.id, cur.type); continue; }
  if (/^:::\s*$/.test(line)) { cur = null; continue; }
  if (cur?.type === "recall" && /^###\s+/.test(line)) types.set(`${cur.id}#${card++}`, "card");
}
console.log("regex proto ids:", [...types].map(([k, v]) => `${k}:${v}`));
