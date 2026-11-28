import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { checkConcepts } from "../scripts/lib/concepts.mjs";
import { lessonFacts } from "../scripts/build.mjs";
import { CURRICULUM, allLessons } from "../assets/manifest.js";

const root = new URL("../", import.meta.url);
const dsa = { id: "dsa" }, la = { id: "la" }, ml = { id: "ml" };
const L = (id, topic = dsa) => ({ id, topic });
// Fake lessonFacts: each lesson has teaching block -01, exercise -02, recall -03 with two cards.
const F = (id) => ({ outline: [{ id: `${id}-01`, type: "concept" }, { id: `${id}-02`, type: "exercise" }, { id: `${id}-03`, type: "recall" }],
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

  it("(D) blocks and checks must exist in that lesson; no blocks is an error", () => {
    const e = errs(run([...both(), C("dsa.z", [], [T("a1", { blocks: ["a1-09", "a2-01"], checks: ["a1-01", "a1-03#5"] })])]));
    expect(e).toEqual([
      "concept dsa.z @ a1: block a1-09 is not a block of a1",
      "concept dsa.z @ a1: block a2-01 is not a block of a1",
      "concept dsa.z @ a1: check a1-01 is not an exercise or recall card of a1",
      "concept dsa.z @ a1: check a1-03#5 is not an exercise or recall card of a1",
    ]);
    expect(errs(run([...both(), C("dsa.z", [], [T("a1", { blocks: [] })])]))).toEqual(["concept dsa.z @ a1: no teaching blocks"]);
    expect(warns(run([...both(), C("dsa.z", [], [T("a1", { checks: [] })])])).filter(m => /never checked/.test(m))).toEqual([]);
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

  it("a taught concept with no check in any written lesson is an error", () => {
    expect(errs(run([...both(), C("dsa.z", [], [T("a1", { checks: [] }), T("a2", { checks: [] })])])))
      .toEqual(["concept dsa.z: taught but never checked (no exercise or recall card in any written lesson)"]);
  });
  it("checks may sit in a later lesson than the first one that teaches the concept", () => {
    expect(run([...both(), C("dsa.z", [], [T("a1", { checks: [] }), T("a2")])])).toEqual([]);
  });
  it("planned-only concept: no 'never checked' error", () => {
    expect(errs(run([...both(), C("dsa.z", [], [P("d9z")])]))).toEqual([]);
  });
  it("a lesson whose facts are missing skips its block checks and does not throw", () => {
    const lessons = [L("a1"), L("a2")];
    const ps = checkConcepts({ version: 1, concepts: both() }, lessons, ["dsa"], { a1: F("a1") }).problems;
    expect(errs(ps)).toEqual([]);
  });
  it("facts without outline: blocks reported missing, no TypeError", () => {
    const lessons = [L("a1"), L("a2")];
    const { outline, ...noOutline } = F("a1");
    const ps = checkConcepts({ version: 1, concepts: both() }, lessons, ["dsa"], { a1: noOutline, a2: F("a2") }).problems;
    expect(errs(ps)).toEqual(["concept dsa.x @ a1: block a1-01 is not a block of a1"]);
  });
});
