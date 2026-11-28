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
