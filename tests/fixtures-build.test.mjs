import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildFixtures, renderLesson } from "../scripts/build.mjs";
import { SRC } from "./fixtures/lesson-src.mjs";

describe("buildFixtures", () => {
  it("renders the fixture page in fixture mode", async () => {
    const { built, errors } = await buildFixtures();
    expect(errors).toEqual([]);
    expect(built).toBe(readdirSync(new URL("./fixtures/pages/", import.meta.url)).filter(f => f.endsWith(".md")).length);
    const html = readFileSync(new URL("../fixtures-out/fx1.html", import.meta.url), "utf8");
    expect(html).toContain("data-fixture");
    expect(html).toContain('data-block="plot" id="fx1-02"');
    expect(html).toContain("/assets/vendor/katex/katex.min.css");
  });
  it("real lessons have no data-fixture", () => {
    const html = renderLesson(SRC, { id: "x1a", title: "T", src: "src/x.md", topic: { title: "Topic" } });
    expect(html).not.toContain("data-fixture");
  });
});
