summary: Card #5 asked what validate.mjs should check in the concept map (assets/concepts.json). Agreed with the educator: 11 error checks and 5 warnings in a pure checkConcepts() that reads block ids through build.mjs lessonFacts. 19 vitest tests; the final 23-concept file gives 0 errors and 1 warning on d1a/d1b/d2b; the educator's 8 seeded faults give 1 error each; about 14 ms added to validate.

# #5 concept map checks

## Asked
What `scripts/validate.mjs` should check in the new concept map: unknown ids, prerequisite cycles, every manifest lesson mapped to concepts, concepts taught by no lesson, cross-course ids. Prove it with a PoC in a lab clone, with timings. The educator owned the format.

## Tried
1. Measured the baseline: `npm run validate` 0.33–0.37 s (3 runs), validator alone 0.12 s, on the dev server (AMD EPYC-Milan, 4 cores, node 24.22.1).
2. The educator hadn't posted a format yet, so I coded against the card's fields. I converted the educator's 41-concept draft from #6 (§4 table) to JSON by script, and wrote a pure `checkConcepts()` in `scripts/lib/concepts.mjs`, called from a new section 1b in validate.mjs.
3. Ran it against the full 30-lesson #6 outline as if every lesson existed: clean. Every planned lesson teaches a concept, and no prerequisite comes late.
4. The educator then posted a richer format: `status: "assumed"`, block-level `taught.blocks` and `checks`, and misconceptions as objects with `probes`. I compared its regex parser with build.mjs `parseSource`: it drifts (see Didn't work). We agreed to read block and card ids only through `lessonFacts`, which gets a new `blockTypes` field.
5. We agreed two changes to the educator's error list: a written lesson that no concept maps to is an ERROR, and the order check runs only within one course. I took in the educator's A–D (assumed, planned on an existing lesson as a warning, misconception objects, blocks/checks/probes) and rewrote the checker and its 19 tests.
6. Re-ran on the final file, and seeded the educator's 8 faults one at a time.

## Found
- **Format** (agreed): `{version:1, concepts:[{id:"<course>.<slug>", title, summary, status?:"assumed", prerequisites:[ids], taught:[{lesson, level, blocks:[ids], checks:[exercise ids or <block>#i card keys], planned?:true}], misconceptions:[{id, belief, fix, probes:[]}]}]}`. The course is the id prefix; the levels live in code.
- **Errors (11):** shape and status; duplicate id; prefix is a manifest course unless assumed; prerequisite exists and isn't the concept itself; no cycle (reported once, with its path); taught by at least one lesson unless assumed (an assumed concept has `taught: []`); taught entries (level known, no duplicate lesson, a non-planned lesson is in the manifest, a planned entry has no blocks or checks, a written entry has at least one block); blocks, checks and probes exist in that lesson; misconception objects (slug id unique within the concept, belief and fix); every manifest lesson maps to a concept; order within a course (a prerequisite is first taught no later than the first lesson that needs it).
- **Warnings (5):** planned on a lesson that is in the manifest; a prerequisite that is only planned; taught but never checked; an exercise or card no concept claims; a lesson teaching a concept from another course.
- **Numbers:** the final file (23 concepts, 27 misconceptions, 2 assumed) gives 0 errors and 1 warning on d1a/d1b/d2b (sliding window still planned in d2b). On today's main (d1a/d1b only) it gives 8 errors, all d2b references, so the file must land with d2b or after it. The check costs 13–14 ms inside validate; `npm run validate` goes from 0.33–0.37 s to 0.35–0.40 s. Alone on synthetic maps: 500 concepts 2.2 ms, 5,000 30 ms, 20,000 74 ms. The test file runs in 21–30 ms of test time. The educator's 8 seeded faults give exactly 1 error each.
- **Builder notes:** `tests/portal.test.mjs` compares `lessonFacts` output with `toEqual`, so it must get the `blockTypes` field. Importing build.mjs from validate costs about 50 ms. If the PM picks the "checks required, blocks optional" day-one variant, swap the two strictness lines (no blocks: error to nothing; no checks: warning to error) and their two test expectations.
- **PM decision (after this PoC):** a written entry with no blocks stays an error. "Taught but never checked" becomes an ERROR per concept: at least one check across its written lessons, not per entry. In `concepts.mjs` that means dropping the per-entry warning and adding a per-concept count of checks. The final file already passes: every concept has checks on every written entry.
- **Under load:** with a load average of about 12 on 4 cores, everything ran about 2× slower (validate 0.72–0.88 s, check 29–59 ms). Take timings on a quiet machine, or report the load next to them.

## Didn't work
- **A second, regex-based parser for block ids** (the educator's prototype, `^::: (\w+) #(\d+)`): it silently drops `:::exercise #01`, which build.mjs accepts. The card keys are also progress keys, so they must come from `lessonFacts`. Repro below.
- **Order over the global `allLessons()` index:** it makes the manifest's topic order decide whether a prerequisite from another course is legal. Order is checked within one course only.
- **Making planned-on-an-existing-lesson an error:** d2b legitimately still plans sliding window, so it is a warning.
- **My first combined fault seed** missed the order fault. That was a bug in the seed script, not the checker: the "first concept in d1a" it picked had just been made assumed. Seed faults one at a time (faults.mjs).
- `board lab clone` copies HEAD only. d2b was neither in it nor committed on the #10 branch, so I added the educator's lab copy of d2b and a lab-only manifest entry. That entry makes `tests/manifest.test.mjs` fail (60 vs 90 minutes); it isn't a real failure.

## Snippets

Code copies are also in `docs/agents/test-engineer/reports/5-artifacts/`.

### scripts/lib/concepts.mjs (final PoC)
```js
// Concept map checks (PoC, card #5; format agreed with the educator on the card thread).
// Pure: takes the parsed map, the manifest's lessons, the course ids and lessonFacts per lesson;
// returns problems. validate.mjs does the I/O and prints them.
//
//   { version: 1, concepts: [ {
//       id: "<course>.<slug>", title, summary, status?: "assumed",
//       prerequisites: [id],
//       taught: [ { lesson, level, blocks: ["d1b-04"], checks: ["d1b-10", "d1b-15#3"], planned?: true } ],
//       misconceptions: [ { id, belief, fix, probes: [exercise id or card key] } ] } ] }
// The course is the id prefix. "assumed" = prior knowledge: no lessons, prefix need not be a course yet.

export const CONCEPT_LEVELS = ["intuition", "maths", "implementation"];
const ID_RE = /^[a-z][a-z0-9]*\.[a-z0-9]+(-[a-z0-9]+)*$/;
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * @param map        parsed concepts.json
 * @param lessons    allLessons() from the manifest (ordered; each has .id and .topic.id)
 * @param courseIds  topics[].id
 * @param factsById  { [lessonId]: lessonFacts(...) } with blockTypes, exercises, cardKeys; a missing entry
 *                   (source failed to parse, build reports it) skips the block checks for that lesson
 */
export function checkConcepts(map, lessons, courseIds, factsById = {}) {
  const out = [];
  const E = (msg) => out.push({ level: "error", msg });
  const W = (msg) => out.push({ level: "warn", msg });
  const stats = { concepts: 0, assumed: 0, plannedOnly: 0 };

  if (!map || map.version !== 1 || !Array.isArray(map.concepts)) { E("concepts.json: need { version: 1, concepts: [...] }"); return { problems: out, stats }; }
  const courses = new Set(courseIds);
  const lessonIdx = new Map(lessons.map((l, i) => [l.id, i]));
  const lessonCourse = new Map(lessons.map(l => [l.id, l.topic.id]));
  const courseOf = (id) => id.split(".")[0];
  const arr = (c, k) => Array.isArray(c?.[k]) ? c[k] : [];
  const assumed = (c) => c?.status === "assumed";

  // Assessable items per lesson (exercise ids + recall card keys) and teaching blocks, from build.mjs lessonFacts.
  const assess = new Map(), blocksOf = new Map();
  for (const [lid, f] of Object.entries(factsById)) {
    assess.set(lid, new Set([...(f.exercises || []).map(e => e.id), ...(f.cardKeys || [])]));
    blocksOf.set(lid, f.blockTypes || {});
  }
  const lessonOfItem = (x) => String(x).replace(/#\d+$/, "").replace(/-\d+$/, "");
  const claimed = new Set();

  // 1. shape, unique ids, course prefix, status
  const byId = new Map();
  for (const [i, c] of map.concepts.entries()) {
    const where = c?.id ? `concept ${c.id}` : `concepts[${i}]`;
    if (typeof c?.id !== "string" || !ID_RE.test(c.id)) { E(`${where}: id must look like "<course>.<slug>" (lowercase, dashes)`); continue; }
    if (byId.has(c.id)) { E(`${where}: duplicate id`); continue; }
    byId.set(c.id, c);
    if (c.status !== undefined && !assumed(c)) E(`${where}: status must be "assumed" or absent`);
    if (!assumed(c) && !courses.has(courseOf(c.id))) E(`${where}: prefix "${courseOf(c.id)}" is not a course in the manifest (${[...courses].join(", ")}); mark it "status": "assumed" if it is prior knowledge`);
    for (const k of ["title", "summary"]) if (!c[k]) E(`${where}: missing ${k}`);
    for (const k of ["prerequisites", "misconceptions", "taught"])
      if (!Array.isArray(c[k])) E(`${where}: ${k} must be an array`);
  }
  stats.concepts = byId.size;

  // 2. prerequisites resolve (across courses too), no self-loop
  for (const c of byId.values())
    for (const p of arr(c, "prerequisites")) {
      if (p === c.id) E(`concept ${c.id}: lists itself as a prerequisite`);
      else if (!byId.has(p)) E(`concept ${c.id}: unknown prerequisite ${p}`);
    }

  // 3. no prerequisite cycles (DFS, three colours); each cycle once, with its path
  const colour = new Map(); const stack = []; const seenCycles = new Set();
  const visit = (id) => {
    colour.set(id, 1); stack.push(id);
    for (const p of arr(byId.get(id), "prerequisites")) {
      if (!byId.has(p) || p === id) continue;
      if (colour.get(p) === 1) {
        const cyc = stack.slice(stack.indexOf(p)).concat(p);
        const key = cyc.slice(0, -1).sort().join(",");
        if (!seenCycles.has(key)) { seenCycles.add(key); E(`prerequisite cycle: ${cyc.join(" → ")}`); }
      } else if (!colour.get(p)) visit(p);
    }
    stack.pop(); colour.set(id, 2);
  };
  for (const id of byId.keys()) if (!colour.get(id)) visit(id);

  // 4. taught entries
  const taughtBy = new Map(); // lessonId -> [conceptId], written (non-planned) entries only
  for (const c of byId.values()) {
    const ts = arr(c, "taught");
    if (assumed(c)) { stats.assumed++; if (ts.length) E(`concept ${c.id}: assumed concepts are taught by no lesson (taught must be [])`); continue; }
    if (!ts.length) E(`concept ${c.id}: taught by no lesson (add the lesson, a planned one, or "status": "assumed")`);
    let live = 0;
    const pairs = new Set();
    for (const t of ts) {
      const where = `concept ${c.id} @ ${t?.lesson}`;
      if (!CONCEPT_LEVELS.includes(t?.level)) E(`${where}: level "${t?.level}" must be one of ${CONCEPT_LEVELS.join("|")}`);
      if (pairs.has(t?.lesson)) E(`concept ${c.id}: lesson ${t?.lesson} listed twice`);
      pairs.add(t?.lesson);
      const exists = lessonIdx.has(t?.lesson);
      if (t?.planned) {
        if (arr(t, "blocks").length || arr(t, "checks").length) E(`${where}: planned entries list no blocks or checks`);
        if (exists) W(`${where}: marked planned but the lesson is in the manifest; drop "planned" once it is written in`);
        continue;
      }
      if (!exists) { E(`${where}: unknown lesson (not in manifest; mark it "planned": true if it is coming)`); continue; }
      live++;
      if (!taughtBy.has(t.lesson)) taughtBy.set(t.lesson, []);
      taughtBy.get(t.lesson).push(c.id);
      if (lessonCourse.get(t.lesson) !== courseOf(c.id))
        W(`concept ${c.id} is taught in ${t.lesson}, a lesson of course ${lessonCourse.get(t.lesson)}`);
      if (!factsById[t.lesson]) continue;
      if (!arr(t, "blocks").length) E(`${where}: no teaching blocks`);
      for (const b of arr(t, "blocks")) if (!(b in blocksOf.get(t.lesson))) E(`${where}: block ${b} is not a block of ${t.lesson}`);
      for (const k of arr(t, "checks")) {
        if (!assess.get(t.lesson).has(k)) E(`${where}: check ${k} is not an exercise or recall card of ${t.lesson}`);
        claimed.add(k);
      }
      if (!arr(t, "checks").length) W(`${where}: taught but never checked (no exercise or recall card)`);
    }
    if (ts.length && !live) stats.plannedOnly++;
  }

  // 5. misconceptions
  for (const c of byId.values()) {
    const ids = new Set();
    for (const [i, m] of arr(c, "misconceptions").entries()) {
      const where = `concept ${c.id} misconception ${m?.id ?? "#" + i}`;
      if (typeof m !== "object" || m === null) { E(`${where}: must be an object {id, belief, fix, probes}`); continue; }
      if (typeof m.id !== "string" || !SLUG_RE.test(m.id)) E(`${where}: id missing or not a lowercase slug`);
      else if (ids.has(m.id)) E(`${where}: duplicate id within the concept`);
      ids.add(m.id);
      if (!m.belief || !m.fix) E(`${where}: needs belief and fix`);
      if (m.probes !== undefined && !Array.isArray(m.probes)) E(`${where}: probes must be an array`);
      for (const p of arr(m, "probes")) {
        const lid = lessonOfItem(p);
        if (!assess.has(lid)) { if (!lessonIdx.has(lid)) E(`${where}: probe ${p} is in no manifest lesson`); }
        else if (!assess.get(lid).has(p)) E(`${where}: probe ${p} is not an exercise or recall card of ${lid}`);
        claimed.add(p);
      }
    }
  }

  // 6. every manifest lesson teaches a concept (error: it is what keeps the map in step with add-lesson)
  for (const l of lessons) if (!taughtBy.has(l.id)) E(`lesson ${l.id}: teaches no concept in concepts.json`);

  // 7. every exercise and recall card is claimed by a concept (check or probe)
  for (const l of lessons) for (const a of assess.get(l.id) || []) if (!claimed.has(a)) W(`${a}: exercise/card claimed by no concept`);

  // 8. order. Same course: a prerequisite is first taught no later than the first lesson that needs it.
  //    Other course: the prerequisite is assumed or taught in some written lesson (topic order is not a learning order).
  const first = new Map();
  for (const [lid, cs] of taughtBy) for (const cid of cs) {
    const i = lessonIdx.get(lid);
    if (!first.has(cid) || i < first.get(cid)) first.set(cid, i);
  }
  for (const c of byId.values()) {
    if (!first.has(c.id)) continue;
    const at = first.get(c.id);
    for (const pid of arr(c, "prerequisites")) {
      const p = byId.get(pid);
      if (!p || assumed(p)) continue;
      if (!first.has(pid)) { W(`concept ${c.id} (taught in ${lessons[at].id}) needs ${pid}, which no written lesson teaches yet`); continue; }
      if (courseOf(pid) === courseOf(c.id) && first.get(pid) > at)
        E(`concept ${c.id} is taught in ${lessons[at].id}, before its prerequisite ${pid} (${lessons[first.get(pid)].id})`);
    }
  }
  return { problems: out, stats };
}
```

### validate.mjs section 1b + build.mjs lessonFacts.blockTypes (diff against HEAD a36916f)
```diff
diff --git a/scripts/build.mjs b/scripts/build.mjs
index 42c3b0e..f668926 100644
--- a/scripts/build.mjs
+++ b/scripts/build.mjs
@@ -252,6 +252,7 @@ export function lessonFacts(text, lessonId) {
     exercises: blocks.filter(b => b.type === "exercise").map(b => ({ id: `${lessonId}-${b.num}`, kind: b.attrs.kind })),
     cards: cardKeys.length,
     cardKeys,
+    blockTypes: Object.fromEntries(blocks.map(b => [`${lessonId}-${b.num}`, b.type])),
   };
 }
 
diff --git a/scripts/validate.mjs b/scripts/validate.mjs
index c661c02..de2dceb 100644
--- a/scripts/validate.mjs
+++ b/scripts/validate.mjs
@@ -12,6 +12,8 @@
 import { readFile, readdir, stat } from "node:fs/promises";
 import path from "node:path";
 import { pathToFileURL } from "node:url";
+import { checkConcepts } from "./lib/concepts.mjs";
+import { lessonFacts } from "./build.mjs";
 import { parseHTML, attr, classes, find, findAll, children, text, line, byTag } from "./lib/html.mjs";
 
 const root = path.resolve(import.meta.dirname, "..");
@@ -83,6 +85,22 @@ for (const t of CURRICULUM.topics) {
   }
 }
 
+// --- 1b. Concept map (assets/concepts.json)
+{
+  const t0 = performance.now();
+  const f = path.join(root, "assets", "concepts.json");
+  let map = null;
+  try { map = JSON.parse(await readFile(f, "utf8")); }
+  catch (e) { err("assets/concepts.json", 0, e.code === "ENOENT" ? "missing" : `invalid JSON: ${e.message}`); }
+  if (map) {
+    const facts = {};
+    for (const l of lessons) { try { facts[l.id] = lessonFacts(await readFile(path.join(root, l.src), "utf8"), l.id); } catch { /* build reports unreadable sources */ } }
+    const { problems: cp } = checkConcepts(map, lessons, CURRICULUM.topics.map(t => t.id), facts);
+    for (const p of cp) (p.level === "error" ? err : warn)("assets/concepts.json", 0, p.msg);
+  }
+  if (process.env.CONCEPTS_TIMING) console.error(`concepts check ${(performance.now() - t0).toFixed(2)} ms`);
+}
+
 // --- 2. Per-page contract
 const relOf = (f) => path.relative(root, f);
 const picked = (f) => onDisk.has(f) && (!only.length || only.some(o => f === o || f.startsWith(o + path.sep)));
```

### tests/concepts.test.mjs (19 tests)
```js
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { checkConcepts } from "../scripts/lib/concepts.mjs";
import { lessonFacts } from "../scripts/build.mjs";
import { CURRICULUM, allLessons } from "../assets/manifest.js";

const root = new URL("../", import.meta.url);
const dsa = { id: "dsa" }, la = { id: "la" }, ml = { id: "ml" };
const L = (id, topic = dsa) => ({ id, topic });
// Fake lessonFacts: each lesson has teaching block -01, exercise -02, recall -03 with two cards.
const F = (id) => ({ blockTypes: { [`${id}-01`]: "concept", [`${id}-02`]: "exercise", [`${id}-03`]: "recall" },
  exercises: [{ id: `${id}-02` }], cardKeys: [`${id}-03#0`, `${id}-03#1`] });
const T = (lesson, extra = {}) => ({ lesson, level: "intuition", blocks: [`${lesson}-01`], checks: [`${lesson}-02`, `${lesson}-03#0`, `${lesson}-03#1`], ...extra });
const P = (lesson) => ({ lesson, level: "maths", planned: true });
const C = (id, prerequisites = [], taught = [T("a1")], more = {}) =>
  ({ id, title: id, summary: "s", prerequisites, misconceptions: [], taught, ...more });
const run = (concepts, lessons = [L("a1"), L("a2")], courses = ["dsa"]) =>
  checkConcepts({ version: 1, concepts }, lessons, courses, Object.fromEntries(lessons.map(l => [l.id, F(l.id)]))).problems;
const errs = (ps) => ps.filter(p => p.level === "error").map(p => p.msg);
const warns = (ps) => ps.filter(p => p.level === "warn").map(p => p.msg);
const both = () => [C("dsa.x", [], [T("a1")]), C("dsa.y", ["dsa.x"], [T("a2")])];

describe("concept map", () => {
  it("the repo's concepts.json has no errors against the manifest and sources", () => {
    const lessons = allLessons();
    const facts = Object.fromEntries(lessons.map(l => [l.id, lessonFacts(readFileSync(new URL(l.src, root), "utf8"), l.id)]));
    const map = JSON.parse(readFileSync(new URL("assets/concepts.json", root), "utf8"));
    expect(errs(checkConcepts(map, lessons, CURRICULUM.topics.map(t => t.id), facts).problems)).toEqual([]);
  });

  it("clean map: no problems", () => expect(run(both())).toEqual([]));

  it("bad shape", () => {
    expect(errs(checkConcepts({ concepts: [] }, [], []).problems)[0]).toMatch(/version: 1/);
    expect(errs(run([{ id: "Bad Id" }, ...both()]))[0]).toMatch(/id must look like/);
    expect(errs(run([...both(), { ...C("dsa.z"), summary: "" }]))).toEqual(["concept dsa.z: missing summary"]);
    expect(errs(run([...both(), { ...C("dsa.z"), status: "done" }]))).toEqual(['concept dsa.z: status must be "assumed" or absent']);
  });

  it("duplicate id", () => expect(errs(run([...both(), C("dsa.x")]))).toEqual(["concept dsa.x: duplicate id"]));

  it("unknown and self prerequisites", () => {
    const e = errs(run([...both(), C("dsa.z", ["dsa.nope", "dsa.z"])]));
    expect(e).toEqual(["concept dsa.z: unknown prerequisite dsa.nope", "concept dsa.z: lists itself as a prerequisite"]);
  });

  it("prerequisite cycle, reported once with its path", () => {
    const e = errs(run([C("dsa.a", ["dsa.c"], [T("a1")]), C("dsa.b", ["dsa.a"], [T("a1")]), C("dsa.c", ["dsa.b"], [T("a2")])]));
    expect(e.filter(m => m.startsWith("prerequisite cycle"))).toEqual(["prerequisite cycle: dsa.a → dsa.c → dsa.b → dsa.a"]);
  });

  it("unknown lesson is an error; planned unknown lesson is fine", () => {
    expect(errs(run([...both(), C("dsa.z", [], [T("a1"), T("zz")])]))).toEqual([expect.stringMatching(/dsa.z @ zz: unknown lesson/)]);
    expect(run([...both(), C("dsa.z", [], [P("d9z")])])).toEqual([]);
  });

  it("(B) planned on a lesson that is in the manifest: warning", () => {
    const ps = run([...both(), C("dsa.z", [], [P("a2")])]);
    expect(errs(ps)).toEqual([]);
    expect(warns(ps)).toEqual([expect.stringMatching(/dsa.z @ a2: marked planned but the lesson is in the manifest/)]);
  });

  it("planned entries list no blocks or checks", () => {
    expect(errs(run([...both(), C("dsa.z", [], [{ ...P("d9z"), blocks: ["d9z-01"] }])]))).toEqual(["concept dsa.z @ d9z: planned entries list no blocks or checks"]);
  });

  it("bad level, lesson listed twice", () => {
    const e = errs(run([...both(), C("dsa.z", [], [T("a1", { level: "deep" }), T("a1")])]));
    expect(e).toEqual([expect.stringMatching(/level "deep"/), "concept dsa.z: lesson a1 listed twice"]);
  });

  it("(A) assumed: no lessons, prefix need not be a course, prerequisite ok in order check", () => {
    const ok = run([C("maths.log", [], [], { status: "assumed" }), C("dsa.x", ["maths.log"], [T("a1")]), C("dsa.y", ["dsa.x"], [T("a2")])]);
    expect(ok).toEqual([]);
    expect(errs(run([...both(), C("maths.log", [], [T("a1")], { status: "assumed" })]))).toEqual(["concept maths.log: assumed concepts are taught by no lesson (taught must be [])"]);
    expect(errs(run([...both(), C("maths.log", [], [])]))).toEqual([
      expect.stringMatching(/prefix "maths" is not a course/), expect.stringMatching(/maths.log: taught by no lesson/)]);
  });

  it("(D) blocks and checks must exist in that lesson; no blocks is an error; no checks warns", () => {
    const e = errs(run([...both(), C("dsa.z", [], [T("a1", { blocks: ["a1-09", "a2-01"], checks: ["a1-01", "a1-03#5"] })])]));
    expect(e).toEqual([
      "concept dsa.z @ a1: block a1-09 is not a block of a1",
      "concept dsa.z @ a1: block a2-01 is not a block of a1",
      "concept dsa.z @ a1: check a1-01 is not an exercise or recall card of a1",
      "concept dsa.z @ a1: check a1-03#5 is not an exercise or recall card of a1",
    ]);
    expect(errs(run([...both(), C("dsa.z", [], [T("a1", { blocks: [] })])]))).toEqual(["concept dsa.z @ a1: no teaching blocks"]);
    expect(warns(run([...both(), C("dsa.z", [], [T("a1", { checks: [] })])]))).toEqual([expect.stringMatching(/dsa.z @ a1: taught but never checked/)]);
  });

  it("(C) misconceptions: object, slug id unique per concept, belief and fix, probes resolve", () => {
    const m = (x) => ({ id: "m1", belief: "b", fix: "f", probes: ["a1-02"], ...x });
    expect(run([...both(), C("dsa.z", [], [T("a1")], { misconceptions: [m()] })])).toEqual([]);
    const e = errs(run([...both(), C("dsa.z", [], [T("a1")], { misconceptions: [
      "a string", m({ id: undefined }), m(), m(), m({ id: "m2", fix: "" }), m({ id: "m3", probes: ["a1-01", "a2-03#9", "zz-02"] })] })]));
    expect(e).toEqual([
      "concept dsa.z misconception #0: must be an object {id, belief, fix, probes}",
      "concept dsa.z misconception #1: id missing or not a lowercase slug",
      "concept dsa.z misconception m1: duplicate id within the concept",
      "concept dsa.z misconception m2: needs belief and fix",
      "concept dsa.z misconception m3: probe a1-01 is not an exercise or recall card of a1",
      "concept dsa.z misconception m3: probe a2-03#9 is not an exercise or recall card of a2",
      "concept dsa.z misconception m3: probe zz-02 is in no manifest lesson",
    ]);
  });

  it("every manifest lesson teaches a concept (error)", () => {
    expect(errs(run([C("dsa.x", [], [T("a1")])]))).toEqual(["lesson a2: teaches no concept in concepts.json"]);
  });

  it("exercise/card claimed by no concept: warning; a probe counts as a claim", () => {
    const ps = run([C("dsa.x", [], [T("a1", { checks: ["a1-02"] })]), C("dsa.y", [], [T("a2")])]);
    expect(warns(ps)).toEqual(["a1-03#0: exercise/card claimed by no concept", "a1-03#1: exercise/card claimed by no concept"]);
    const probed = run([C("dsa.x", [], [T("a1", { checks: ["a1-02"] })], { misconceptions: [{ id: "m", belief: "b", fix: "f", probes: ["a1-03#0", "a1-03#1"] }] }), C("dsa.y", [], [T("a2")])]);
    expect(probed).toEqual([]);
  });

  it("concept taught by no lesson and not assumed", () => {
    expect(errs(run([...both(), C("dsa.z", [], [])]))).toEqual([expect.stringMatching(/dsa.z: taught by no lesson/)]);
  });

  it("order: prerequisite taught after the concept that needs it (same course)", () => {
    expect(errs(run([C("dsa.x", ["dsa.y"], [T("a1")]), C("dsa.y", [], [T("a2")])]))).toEqual(["concept dsa.x is taught in a1, before its prerequisite dsa.y (a2)"]);
    expect(run([C("dsa.x", ["dsa.y"], [T("a1")]), C("dsa.y", [], [T("a1"), T("a2")])])).toEqual([]); // same lesson is fine
  });

  it("order: prerequisite only planned is a warning", () => {
    const ps = run([...both(), C("dsa.z", ["dsa.p"], [T("a1")]), C("dsa.p", [], [P("d9z")])]);
    expect(errs(ps)).toEqual([]);
    expect(warns(ps)).toEqual([expect.stringMatching(/dsa.z \(taught in a1\) needs dsa.p, which no written lesson teaches yet/)]);
  });

  it("cross-course: prerequisites resolve, order ignores topic order, foreign concept in a lesson warns", () => {
    // ml listed before la in the manifest: ml.reg needs la.vec taught later in global order; not an error
    const lessons = [L("m1", ml), L("l1", la)];
    expect(run([C("la.vec", [], [T("l1")]), C("ml.reg", ["la.vec"], [T("m1")])], lessons, ["ml", "la"])).toEqual([]);
    const bad = run([C("la.vec", [], [T("l1")]), C("ml.reg", ["la.nope"], [T("m1")]), C("la.dot", [], [T("m1")])], lessons, ["ml", "la"]);
    expect(errs(bad)).toEqual(["concept ml.reg: unknown prerequisite la.nope"]);
    expect(warns(bad)).toEqual(["concept la.dot is taught in m1, a lesson of course ml"]);
  });
});
```

### Educator's 8 seeded faults, one at a time (run from the lab root: `node tools/faults.mjs concepts.json`)
```js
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
```

### Final file against d1a/d1b only (shows the d2b dependency)
```js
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
```

### Scale timing on synthetic maps
```js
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
```

### Parser drift repro: regex vs build.mjs (`node parser-divergence.mjs parser-divergence.md`)
```markdown
:::exercise #01 kind=predict
```js
// a fence that contains a closing marker
:::
```
:::

::: recall #02
### one
a
### two
b
:::
```
```js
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
```

### #6 concept table to JSON (first, provisional format; superseded by the educator's file)
```python
# Converts educator #6 §4 concept table into the provisional concepts.json.
import json, re, sys
src = open(sys.argv[1]).read()
sec = src.split("## 4.")[1].split("## 5.")[1-1]
LV = {"I": "intuition", "M": "maths", "Impl": "implementation"}
EXIST = {"d1a", "d1b"}
out = []
for row in sec.splitlines():
    m = re.match(r"\| (dsa\.[\w-]+) \| (.*?) \| (\w+) \| (.*?) \|", row)
    if not m: continue
    cid, pre, lv, les = m.groups()
    pre = [] if pre.strip() in ("–", "(all above)") else [p.strip() for p in pre.split(",")]
    taught = []
    for l in les.split(","):
        l = l.strip(); e = {"lesson": l, "level": LV[lv]}
        if l not in EXIST: e["planned"] = True
        taught.append(e)
    out.append({"id": cid, "title": cid.split(".")[1].replace("-", " "), "prerequisites": pre,
                "misconceptions": [], "taught": taught})
json.dump({"version": 1, "concepts": out}, sys.stdout, indent=1)
```

## Lab files
`~/lab/tutor-agent/5/`:
- `clone/`: `board lab clone` of HEAD a36916f. Changed: `scripts/lib/concepts.mjs` (new), `scripts/validate.mjs` (section 1b), `scripts/build.mjs` (`blockTypes`), `tests/concepts.test.mjs` (new), `assets/concepts.json` (the educator's final file), plus lab-only `assets/manifest.js` (a d2b entry) and `src/dsa/foundations/d2b-two-pointers.md` (the educator's copy).
- `concepts.json`: the educator's final map (identical to `docs/agents/educator/reports/5-artifacts/concepts.json`). `concepts.agreed.json`: my copy of it.
- `check-concepts.mjs`, `run-te.mjs`, `use-map.mjs`, `d2b-two-pointers.md`: the educator's prototype checker, the runner they used for my checker, the mastery/path demo, and the d2b source.
- `tools/table2json.py`: the #6 table converter. `fullplan.mjs`: my first checker against the full 30-lesson outline (old format). `scale.mjs` / `scale2.mjs`: synthetic timing, old and new format. `order-debug.mjs`: the single-fault order check. `faults.mjs`: the 8 seeded faults. `no-d2b.mjs`: the final file on d1a/d1b only.
- `div/`: the parser drift repro (`x.md`, `cmp.mjs`, `imp.mjs`, the import timing of build.mjs).
