import { describe, expect, it } from "vitest";
import { blockName, lessonFacts, lessonOutline, parseSource, renderLesson } from "../scripts/build.mjs";
import { SRC } from "./fixtures/lesson-src.mjs";

const lesson = { id: "x1a", title: "T", src: "src/x.md", topic: { title: "Topic" } };

describe("build", () => {
  it("parses blocks and frontmatter, ignoring ::: inside fences", () => {
    const { meta, blocks } = parseSource("---\nid: a\n---\n::: concept #01\n```\n:::\n```\n:::\n");
    expect(meta.id).toBe("a");
    expect(blocks).toHaveLength(1);
    expect(blocks[0].body).toContain(":::");
  });

  it("renders every block type to the page contract", () => {
    const html = renderLesson(SRC, lesson);
    expect(html).toContain('data-block="concept" id="x1a-01"');
    expect(html).toContain('<div class="callout warn">\n<div class="tag">Careful</div>');
    expect(html).toContain('<code class="language-javascript">if (a &lt; b) {}');
    expect(html).toContain('data-block="stepper" id="x1a-02" data-kind="array"');
    expect(html).toContain('data-lang="js"');
    expect(html).toContain("<output>true\n</output>".replace("\n", ""));
    const specs = [...html.matchAll(/<script type="application\/json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
    expect(specs[1]).toMatchObject({ solution: "function f() { return 1; }", hints: ["Return <strong>one</strong>."] });
    expect(specs[2]).toMatchObject({ options: ["no", "<code>yes</code>"], answer: 1 });
    expect(html.match(/<dt>/g)).toHaveLength(2);
  });

  it("reports source errors with a line number", () => {
    expect(() => renderLesson("---\nid: x1a\n---\n\nloose text\n", lesson)).toThrow(/outside a block/);
    expect(() => renderLesson("---\nid: x1a\n---\n::: widget #01\n:::\n", lesson)).toThrow(/unknown block type/);
    expect(() => renderLesson("---\nid: x1a\n---\n::: concept #01\n:::\n::: concept #01\n:::\n", lesson)).toThrow(/duplicate/);
    expect(() => renderLesson("---\nid: x1a\n---\n::: exercise #01 kind=complete\n```js\nf\n```\n:::\n", lesson)).toThrow(/tests/);
  });
});

describe("outline", () => {
  const names = (src) => lessonOutline(parseSource(src).blocks, "x1a");
  const one = (head, body = "x") => names(`::: ${head}\n${body}\n:::`)[0];
  it("title wins", () => {
    expect(one('stepper #02 kind=array title="Watch it run"').html).toBe("Watch it run");
  });
  it("concept uses its first heading", () => {
    expect(one("concept #01", "## Heading\ntext").html).toBe("Heading");
    expect(one("concept #01", "just text").html).toBe("Reading");
  });
  it("exercise kinds", () => {
    const got = ["predict", "fix", "complete", "mcq"].map(k => one(`exercise #04 kind=${k}`).html);
    expect(got).toEqual(["Predict the output", "Fix the code", "Complete the function", "Pick the answer"]);
  });
  it("recall counts cards", () => {
    expect(one("recall #05", "### a\nx\n### b\ny").html).toBe("Recall cards (2)");
  });
  it("labels", () => {
    expect(one("playground #03").html).toBe("Try it");
    expect(one('bridge #02 tag="Midpoints"').html).toBe("Midpoints");
  });
  it("numbers follow reading order", () => {
    const o = names("::: concept #01\na\n:::\n\n::: concept #09\nb\n:::\n\n::: concept #03\nc\n:::");
    expect(o.map(x => x.n)).toEqual([1, 2, 3]);
    expect(o.map(x => x.id)).toEqual(["x1a-01", "x1a-09", "x1a-03"]);
  });
  it("title markdown is inline and escaped", () => {
    const o = one('concept #01 title="Why `lo < hi`"');
    expect(o.html).toContain("<code>lo &lt; hi</code>");
    expect(o.text).toBe("Why lo < hi");
  });
  it("empty title is a source error", () => {
    expect(() => names('::: concept #01 title=""\nx\n:::')).toThrow(/title= is empty/);
    expect(() => blockName(parseSource('::: concept #01 title=""\nx\n:::').blocks[0])).toThrow(/title= is empty/);
  });
  it("lessonFacts carries outline", () => {
    const f = lessonFacts(SRC, "x1a");
    expect(f.outline.length).toBe(f.blocks);
  });
});

describe("lesson chrome", () => {
  const l1 = { id: "x1a", title: "T", src: "src/x.md", topic: { title: "Topic" }, minutes: 25, path: "/content/t/m/x1a.html" };
  const l2 = { id: "x1b", title: "Second one", path: "/content/t/m/x1b.html" };
  const ctx = {
    site: { title: "Teaching Center" },
    course: { title: "Course C", url: "/content/t/" },
    module: { title: "Module M", url: "/content/t/m/" },
    index: 1, count: 2, prev: null, next: l2,
    cardKeys: { x1a: [], x1b: ["x1b-01#0"] },
  };
  const page = (src = SRC, c = ctx) => renderLesson(src, l1, c);
  const M = parseSource(SRC).blocks.length;
  const withGoals = (goals) => `---\nid: x1a\ngoals:\n${goals.map(g => `  - "${g}"`).join("\n")}\n---\n::: concept #01\nx\n:::\n`;

  it("nav and crumbs", () => {
    const html = page();
    expect(html).toContain('<nav class="site-nav"');
    expect(html).toMatch(/<a href="\/" aria-current="page">Courses<\/a>/);
    const crumbs = /<nav class="crumbs"[^>]*>([\s\S]*?)<\/nav>/.exec(html)[1];
    expect(crumbs).toContain('<a href="/content/t/">Course C</a>');
    expect(crumbs).toContain('<a href="/content/t/m/">Module M</a>');
    expect(crumbs).toMatch(/<span>Fixture<\/span>$/);
  });
  it("bar", () => {
    const html = page();
    expect(html).toMatch(new RegExp(`data-part="pos"[^>]*>${M} blocks<`));
    expect(html).toContain('aria-label="Previous block"');
    expect(html).toContain('aria-label="Next block"');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-label="Reading position"');
  });
  it("outline lists every block in order", () => {
    const html = page();
    const outline = [...html.matchAll(/<a href="#(x1a-\d+)"/g)].map(m => m[1]);
    const blocks = [...html.matchAll(/<section class="block"[^>]* id="(x1a-\d+)"/g)].map(m => m[1]);
    expect(outline.length).toBe(M);
    expect(outline).toEqual(blocks);
    expect(html).toContain(`<summary>In this lesson (${M})</summary>`);
  });
  it("header", () => {
    const html = page();
    expect(html).toContain("Lesson 1 of 2 · about 25 min · <span data-part=\"exercises\">2 exercises</span>");
    expect(html).toContain("After this lesson you can:");
    expect(/<ul class="lesson-goals">([\s\S]*?)<\/ul>/.exec(html)[1].match(/<li>/g)).toHaveLength(1);
    expect(html).toContain('<div class="resume" hidden>');
    expect(html).toContain("Mark as read");
  });
  it("no goals, no goals list", () => {
    const html = page("---\nid: x1a\n---\n::: concept #01\nx\n:::\n");
    expect(html).not.toContain("After this lesson you can:");
    expect(html).not.toContain("lesson-goals");
  });
  it("goals render math", () => {
    const html = page(withGoals(["know $x$"]));
    expect(/<header>[\s\S]*<\/header>/.exec(html)[0]).toContain("katex");
    expect(html).toContain('<link rel="stylesheet" href="/assets/vendor/katex/katex.min.css">');
  });
  it("label row replaces .tag", () => {
    const html = page();
    expect(html).not.toMatch(/<section class="block"[^>]*>\n<div class="tag">/);
    expect(html).toContain("Block 2 · Step through");
    expect(html).toContain('<h3 class="block-title">Practice 1: ');
    expect(html).toContain('<div class="callout warn">\n<div class="tag">Careful</div>');
  });
  it("title= shows as block-title on a non-concept block", () => {
    const html = page('---\nid: x1a\n---\n::: playground #01 title="Poke it"\n```js\n1\n```\n:::\n');
    expect(html).toContain('<h3 class="block-title">Poke it</h3>');
  });
  it("pager", () => {
    const html = page();
    expect(html).toContain('<nav class="lesson-pager" aria-label="Lessons">');
    expect(html).toMatch(/class="pager-prev" href="\/content\/t\/m\/"[\s\S]*?Back to Module M/);
    expect(html).toMatch(/class="pager-next" href="\/content\/t\/m\/x1b.html"[\s\S]*?Next lesson[\s\S]*?Second one/);
    const both = page(SRC, { ...ctx, prev: { id: "x0", title: "Before", path: "/p.html" }, next: null });
    expect(both).toMatch(/Previous lesson[\s\S]*?Before/);
    expect(both).toMatch(/class="pager-next" href="\/content\/t\/m\/"[\s\S]*?Back to Module M/);
  });
  it("fixture mode", () => {
    const html = renderLesson(SRC, l1);
    expect(html).not.toContain("site-nav");
    expect(html).not.toContain("lesson-pager");
    expect(html).not.toContain('href="/content/t/"');
    expect(html).toContain("lesson-outline");
    expect(html).toContain('class="lesson-bar"');
  });
  it("lesson-data", () => {
    const html = page();
    const data = JSON.parse(/<script type="application\/json" id="lesson-data">([\s\S]*?)<\/script>/.exec(html)[1]);
    expect(data.outline.length).toBe(M);
    expect(Object.keys(data.outline[0]).sort()).toEqual(["id", "n", "text", "type"]);
    expect(data.lessons.x1b.cardKeys).toEqual(["x1b-01#0"]);
  });
});

describe("build stepper checks", () => {
  const head = "---\nid: x1a\n---\n";
  const tree = (kind, steps) => `${head}::: stepper #02 kind=${kind}\n\`\`\`json\n${JSON.stringify({ steps })}\n\`\`\`\n:::\n`;
  const ok = [{ label: "a", state: { level: [1, 2, 3] } }, { label: "b", state: { mark: [1] } }];
  it("rejects a tree step with a mark on a missing node", () => {
    const src = tree("tree", [ok[0], { label: "b", state: { mark: [9] } }]);
    let err;
    try { renderLesson(src, lesson); } catch (e) { err = e; }
    expect(err.message).toMatch(/#02 stepper: step 2: mark 9 is not a node/);
    expect(err.line).toBe(parseSource(src).blocks[0].line);
  });
  it("rejects an unknown stepper kind", () => {
    expect(() => renderLesson(tree("heap", ok), lesson)).toThrow(/kind/);
  });
  const bad = (kind, json, kindAttr = kind) => `${head}::: stepper #02 kind=${kindAttr}\n\`\`\`json\n${JSON.stringify(json)}\n\`\`\`\n:::\n`;
  const failsClean = (src, re) => {
    let err;
    try { renderLesson(src, lesson); } catch (e) { err = e; }
    expect(err?.constructor.name).toBe("SourceError");
    expect(err.message).toMatch(re);
    expect(err.line).toBe(parseSource(src).blocks[0].line);
  };
  it("reports malformed new-kind specs as SourceErrors, not TypeErrors", () => {
    failsClean(bad("tree", { steps: {} }), /#02 stepper: spec: "steps" must be an array/);
    failsClean(bad("tree", { steps: [null, null] }), /#02 stepper: step 1: a step must be an object/);
    failsClean(bad("tree", { steps: [{ state: { nodes: [null] } }, ok[1]] }), /#02 stepper: step 1: node 1 needs an "id"/);
  });
  it("reports a spec-level error with the spec: prefix", () => {
    failsClean(bad("graph", { steps: [{ state: {} }] }), /#02 stepper: spec: stepper kind=graph needs a spec-level "graph"/);
  });
  it("accepts a valid tree stepper", () => {
    expect(renderLesson(tree("tree", ok), lesson)).toContain('data-kind="tree"');
  });
});
