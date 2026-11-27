import { checkConcepts } from "../clone/scripts/lib/concepts.mjs";
for (const [N, NL] of [[23, 3], [500, 100], [5000, 1000], [20000, 4000]]) {
  const topic = { id: "dsa" };
  const lessons = Array.from({ length: NL }, (_, i) => ({ id: "l" + i, topic }));
  const facts = Object.fromEntries(lessons.map(l => [l.id, { blockTypes: { [l.id + "-01"]: "concept", [l.id + "-02"]: "exercise" }, exercises: [{ id: l.id + "-02" }], cardKeys: [l.id + "-03#0"] }]));
  const concepts = Array.from({ length: N }, (_, i) => { const l = "l" + Math.floor(i * NL / N); return {
    id: "dsa.c" + i, title: "c", summary: "s",
    misconceptions: [{ id: "m", belief: "b", fix: "f", probes: [l + "-03#0"] }],
    prerequisites: [1, 2, 3].map(k => i - k * 7).filter(j => j >= 0).map(j => "dsa.c" + j),
    taught: [{ lesson: l, level: "maths", blocks: [l + "-01"], checks: [l + "-02"] }] }; });
  const map = { version: 1, concepts }; const runs = []; let r;
  for (let k = 0; k < 7; k++) { const t = performance.now(); r = checkConcepts(map, lessons, ["dsa"], facts); runs.push(performance.now() - t); }
  runs.sort((a, b) => a - b);
  console.log(`${N} concepts / ${NL} lessons: median ${runs[3].toFixed(2)} ms, problems ${r.problems.length}`);
}
