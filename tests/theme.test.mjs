import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

const css = readFileSync(path.join(import.meta.dirname, "..", "assets", "styles.css"), "utf8");

/** Body of the first rule whose selector line starts with `selector`, brace-matched. */
function block(src, selector, from = 0) {
  const i = src.indexOf(selector + " {", from);
  if (i < 0) return null;
  const open = src.indexOf("{", i);
  let depth = 0;
  for (let j = open; j < src.length; j++) {
    if (src[j] === "{") depth++;
    else if (src[j] === "}" && --depth === 0) return src.slice(open + 1, j);
  }
  return null;
}
function vars(body) {
  const out = {};
  for (const m of (body || "").matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}

const light = vars(block(css, ":root"));
const dark = vars(block(css, ':root[data-theme="dark"]'));
const mq = css.indexOf("@media (prefers-color-scheme: dark)");
const mqDark = mq < 0 ? {} : vars(block(css, ':root:not([data-theme="light"])', mq));

function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map(v => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const PAIRS = ["ink/bg", "ink/card", "dim/bg", "dim/card", "dim/sunk", "acc/bg", "acc/card", "acc/acc-soft",
  "on-acc/acc", "org/org-soft", "ok/ok-soft", "bad/bad-soft", "bad/card", "code-fg/code-bg"];

describe("theme tokens", () => {
  for (const [name, theme] of [["light", light], ["dark", dark]]) {
    describe(name, () => {
      for (const pair of PAIRS) {
        it(`${pair} >= 4.5:1`, () => {
          const [fg, bg] = pair.split("/");
          expect(theme[`--${fg}`], `--${fg}`).toMatch(/^#[0-9a-f]{6}$/i);
          expect(theme[`--${bg}`], `--${bg}`).toMatch(/^#[0-9a-f]{6}$/i);
          expect(contrast(theme[`--${fg}`], theme[`--${bg}`])).toBeGreaterThanOrEqual(4.5);
        });
      }
    });
  }
  it("prefers-color-scheme dark block equals the data-theme=dark block", () => {
    expect(Object.keys(dark).length).toBeGreaterThan(10);
    expect(mqDark).toEqual(dark);
  });
});
