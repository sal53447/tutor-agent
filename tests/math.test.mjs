import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderLesson, lessonFacts } from "../scripts/build.mjs";
import { SRC } from "./fixtures/lesson-src.mjs";

const lesson = { id: "x1a", title: "T", src: "src/x.md", topic: { title: "Topic" } };
const page = (body) => renderLesson("---\nid: x1a\n---\n" + body, lesson);
const concept = (text) => page(`::: concept #01\n${text}\n:::\n`);
const LINK = '<link rel="stylesheet" href="/assets/vendor/katex/katex.min.css">';

describe("math", () => {
  it("inline math renders", () => {
    const html = concept("A $\\hat y = mx + b$ line.");
    expect(html).toContain('class="katex"');
    expect(html).toContain(LINK);
  });
  it("display math renders", () => {
    const html = concept("$$\n\\frac{1}{n}\n$$");
    expect(html).toContain('<div class="math-display">');
    expect(html).toContain("katex-display");
  });
  it("one-character inline math matches", () => {
    expect(concept("so $x$ here")).toContain('class="katex"');
  });
  it("dollar amounts stay text", () => {
    const html = concept("costs $5 and $10");
    expect(html).not.toContain("katex");
    expect(html).toContain("costs $5 and $10");
  });
  it("escaped dollar", () => {
    const html = concept("a \\$ b");
    expect(html).toContain("a $ b");
    expect(html).not.toContain("katex");
  });
  it("code stays literal", () => {
    expect(concept("`$x$`")).toContain("<code>$x$</code>");
    expect(concept("```bash\necho $HOME $PATH\n```")).not.toContain("katex");
  });
  it("math only in an mcq option gets the stylesheet", () => {
    const html = page("::: exercise #01 kind=mcq\nPick.\n\n- [x] $O(\\log n)$\n- [ ] linear\n:::\n");
    expect(html).toContain(LINK);
  });
  it("math in a hint and an explain fence gets the stylesheet", () => {
    const ex = (fence) => page(`::: exercise #01 kind=complete\nDo.\n\n\`\`\`js\nf\n\`\`\`\n\n\`\`\`js tests\nt\n\`\`\`\n\n\`\`\`js solution\ns\n\`\`\`\n\n${fence}\n:::\n`);
    expect(ex("```hint\nUse $n$.\n```")).toContain(LINK);
    expect(ex("```explain\nBecause $n$.\n```")).toContain(LINK);
  });
  it("bad TeX fails with line and block", () => {
    let err;
    try { page("::: concept #01\nbad $\\frac{1}{$ here\n:::\n"); } catch (e) { err = e; }
    expect(err).toBeDefined();
    expect(err.message).toMatch(/#01 concept: math: .*\\frac\{1\}\{/);
    expect(err.line).toBe(4);
  });
  it("math flag resets between renders", () => {
    concept("$x$");
    expect(concept("plain")).not.toContain("katex");
  });
  it("pages without math are unchanged", () => {
    const html = renderLesson(SRC, lesson);
    expect(html).not.toContain("katex");
    expect(html).toBe(readFileSync(new URL("./fixtures/lesson-src.expected.html", import.meta.url), "utf8"));
  });
  it("goals are rendered without math", () => {
    const g = (goal) => lessonFacts(`---\nid: x1a\ngoals:\n  - "${goal}"\n---\n::: concept #01\nx\n:::\n`, "x1a").goals;
    const ok = g("know $x$ well");
    expect(ok[0]).toContain("$x$");
    expect(ok[0]).not.toContain("katex");
    expect(() => g("bad $\\frac{$ tex")).not.toThrow();
  });
});
