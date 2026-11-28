// Concept map checks (card #5; format agreed with the educator on the card thread).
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
 * @param factsById  { [lessonId]: lessonFacts(...) } with outline ({id, type} per block), exercises, cardKeys; a missing entry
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
    blocksOf.set(lid, Object.fromEntries((f.outline || []).map(o => [o.id, o.type])));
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
    let live = 0, checked = 0;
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
      checked += arr(t, "checks").length;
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
    }
    if (live && !checked) E(`concept ${c.id}: taught but never checked (no exercise or recall card in any written lesson)`);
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
