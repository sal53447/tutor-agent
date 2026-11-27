summary: Card #3 implementation plan in 6 tasks: KaTeX math in the build, the `::: plot` spec and its build-time checks, validate rules, the fixture test page and boot's fixture mode, the JSXGraph plot widget with its smoke checks, and math on the review page.

# Math and Plot Blocks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lessons can carry KaTeX formulas (`$…$` / `$$…$$` in any prose, rendered at build time) and a `::: plot` block drawn by JSXGraph, proven on a regression-line test page outside the manifest.

**Architecture:** A `marked` extension in `scripts/build.mjs` turns math into KaTeX HTML and flags the page so it links the KaTeX stylesheet. The plot spec is checked, compiled and evaluated by one pure module (`assets/runtime/plot-spec.js`) that both the build (node) and the widget (browser) import; the widget draws with a vendored JSXGraph loaded by dynamic import. A fixture source under `tests/fixtures/pages/` is rendered by `buildFixtures()` into gitignored `fixtures-out/` and booted in a fixture mode that skips the manifest; smoke drives it.

**Tech Stack:** Node ≥20 ESM, marked 14, katex 0.19.1 (build time only), jsxgraph 1.14.3 (vendored with esbuild), vitest 2, playwright-core (smoke).

**Spec:** `docs/superpowers/specs/2026-11-27-math-plot-blocks-design.md`

## Global Constraints

- Pages without math or a plot must build **byte-identical** to today and load nothing new.
- Pin `katex` and `jsxgraph` exactly in `package.json` devDependencies (no `^`), like the other deps. (Spec §5 says "latest 0.16.x" for katex in one place and "latest stable" in "Left to the builder"; latest stable is 0.19.1. Use 0.19.1.)
- KaTeX options: `throwOnError: true`, `strict: "error"`, `output: "htmlAndMathml"`.
- Stylesheet href exactly `/assets/vendor/katex/katex.min.css`; JSXGraph at `/assets/vendor/jsxgraph.js`.
- Plot spec keys exactly `x y points fns params residuals readouts`; unknown keys are a build error. No JSXGraph names in the spec.
- Theme tokens (#12 names): line `--acc`, points `--org`, residuals `--dim` dashed, grid/ticks `--line`, axes `--dim`, tick labels `--dim` + `--mono`, board bg/border `--card`/`--line`.
- Default tag for plot: `Explore`. Plots record no progress.
- Source errors use the existing shape `src/…md:LINE  #NN <type>: <message>`.
- No manifest, portal-page or progress-store change. No content agents.
- Smoke here: `CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`.

## Review Focus

1. **Dollar signs in ordinary prose and code** ("costs $5 and $10", `` `$x$` ``, `\$`, shell `$HOME` in a fence) must stay text: pinned in Task 1 tests.
2. **Math only inside JSON-stored HTML** (an MCQ option, a hint, an explain fence) must still get the stylesheet: pinned in Task 1.
3. **A readout typo** (`ReferenceError`) or a readout returning `NaN`/a string must fail the build, while a curve like `1 / x` that is non-finite at one sample must pass: pinned in Task 2.
4. **Phone width**: tick labels stay ≥ 11 px and the page doesn't scroll sideways at 390 px; a long display formula scrolls inside `.math-display`: pinned in Task 5 smoke (fixture has a long formula).
5. **Live theme toggle after mount**: the line colour follows `data-theme` without a redraw: pinned in Task 5 smoke.

---

## File map

| file | task | responsibility |
|---|---|---|
| `package.json`, `package-lock.json` | 1, 5 | pin `katex`, `jsxgraph` |
| `scripts/vendor.mjs`, `assets/vendor/katex/**`, `assets/vendor/jsxgraph.js`, `assets/vendor/VERSIONS.json` | 1, 5 | vendored files + licences |
| `scripts/build.mjs` | 1, 2, 4 | math extension, plot case, `buildFixtures()` |
| `assets/runtime/plot-spec.js` (new) | 2 | pure: spec errors, compile, evaluate, format |
| `scripts/validate.mjs` | 3 | `plot` type, visual rule, KaTeX link rule |
| `tests/fixtures/pages/fx1-math-plot.md` (new), `.gitignore` | 4 | the test page |
| `assets/runtime/boot.js` | 4, 5 | fixture mode; `plot` in `WIDGETS` |
| `assets/runtime/widgets/plot.js` (new) | 5 | sliders, readouts, JSXGraph board |
| `assets/styles.css` | 1, 5 | `.math-display`; `.plot-*` |
| `scripts/smoke.mjs` | 5, 6 | fixture checks, `checkPlots`, review math check |
| `assets/runtime/ui.js`, `assets/runtime/review.js` | 6 | runtime KaTeX link on review page |
| `tests/math.test.mjs`, `tests/plot-spec.test.mjs`, `tests/fixtures-build.test.mjs` (new) | 1, 2, 4 | vitest |
| `.claude/skills/content-format/SKILL.md`, `.claude/skills/site-contract/SKILL.md` (+ its widgets reference), `CLAUDE.md` | 1, 2, 4, 5 | docs |

---

### Task 1: Math in the build (KaTeX)

**Files:**
- Modify: `package.json`, `scripts/vendor.mjs`, `scripts/build.mjs` (md instance ~L30, `renderBlock` ~L120, `renderLesson` ~L214), `assets/styles.css`, `.claude/skills/content-format/SKILL.md`
- Create: `assets/vendor/katex/katex.min.css`, `assets/vendor/katex/fonts/*.woff2`, `assets/vendor/katex/LICENSE-katex.txt` (generated by vendor)
- Test: `tests/math.test.mjs`

**Interfaces:**
- Produces: `export const KATEX_CSS = "/assets/vendor/katex/katex.min.css"` in `build.mjs`; `class MathError extends Error { tex: string }` (internal); math detection is a module-level flag reset at the start of each `renderLesson`.

- [ ] **Step 1: Install and pin.** `npm install` then `npm install --save-dev --save-exact katex@0.19.1`. Check `package.json` shows `"katex": "0.19.1"`.

- [ ] **Step 2: Write failing tests** in `tests/math.test.mjs` (use the `lesson` object shape from `tests/build.test.mjs`; helper `page(body)` = `renderLesson("---\nid: x1a\n---\n" + body, lesson)`):
  - `inline math renders`: `::: concept #01\nA $\\hat y = mx + b$ line.\n:::` → contains `class="katex"`, and contains `<link rel="stylesheet" href="/assets/vendor/katex/katex.min.css">`.
  - `display math renders`: `$$\n\\frac{1}{n}\n$$` on own lines → contains `<div class="math-display">` and `katex-display`.
  - `dollar amounts stay text`: `costs $5 and $10` → no `katex`, text `costs $5 and $10` present, and **no** KaTeX link.
  - `escaped dollar`: `a \\$ b` → contains `a $ b`, no `katex`.
  - `code stays literal`: `` `$x$` `` → contains `<code>$x$</code>`; a ```` ```bash\necho $HOME $PATH\n``` ```` fence → no `katex`.
  - `math only in an mcq option gets the stylesheet`: mcq with `- [x] $O(\\log n)$` and `- [ ] linear` → link present.
  - `math in a hint and an explain fence gets the stylesheet` (exercise kind=complete with ```` ```hint ```` containing `$n$`).
  - `bad TeX fails with line and block`: block starting on line 4 with `$\\frac{1}{$` → throws matching `/#01 concept: math: .*\\frac\{1\}\{/` and `e.line === 4`.
  - `pages without math are unchanged`: `renderLesson(SRC, lesson)` (fixture from `tests/fixtures/lesson-src.mjs`) has no `katex`; and its output equals a snapshot taken **before** the change: save it first with `git stash`-free method: in Step 3 run `node -e` to write `tests/fixtures/lesson-src.expected.html` from the current `renderLesson(SRC, …)` and commit it with this task; the test compares to it.

- [ ] **Step 3: Record the byte-identity baseline** (before touching build.mjs): `node --input-type=module -e 'import {renderLesson} from "./scripts/build.mjs"; import {SRC} from "./tests/fixtures/lesson-src.mjs"; import fs from "node:fs"; fs.writeFileSync("tests/fixtures/lesson-src.expected.html", renderLesson(SRC, {id:"x1a",title:"T",src:"src/x.md",topic:{title:"Topic"}}))'`. Also `npm run build && cp -r content /tmp/../$SCRATCH/content-before` (any scratch dir) for the whole-site diff in Step 7.

- [ ] **Step 4: Run** `npx vitest run tests/math.test.mjs` → FAIL (no `katex`).

- [ ] **Step 5: Implement in `build.mjs`:**
  - `import katex from "katex"`.
  - A `marked` extension pair on `md` (`md.use({ extensions: [...] })`): block-level `mathBlock` (`$$` line, content, `$$` line → `<div class="math-display">` + `katex.renderToString(tex, { displayMode: true, ...OPTS })`), inline `mathInline` with the Pandoc rule: `/^\$(?![\s$])((?:\\.|[^\\$])*?[^\s\\])\$(?!\d)/` (single-char form `$x$` must also match; adjust so `[^\s\\]` covers it). `\$` stays a literal dollar (marked's escape handles it; verify with the test).
  - Every successful render sets `mathUsed = true`; KaTeX `ParseError` is rethrown as `MathError(message, tex)`.
  - In `renderBlock`, catch `MathError` around the whole body render and call `fail(\`math: ${e.message} in "${e.tex.slice(0, 40)}"\`)`.
  - In `renderLesson`: reset `mathUsed = false` before rendering blocks; after, insert `<link rel="stylesheet" href="${KATEX_CSS}">\n` after the styles.css link only when `mathUsed`.

- [ ] **Step 6: Vendor.** In `scripts/vendor.mjs` copy `katex/dist/katex.min.css` → `assets/vendor/katex/katex.min.css`, every `katex/dist/fonts/*.woff2` → `assets/vendor/katex/fonts/`, `katex/LICENSE` → `assets/vendor/katex/LICENSE-katex.txt`; add `"katex"` to the `VERSIONS.json` list. Run `npm run vendor`; check `assets/vendor/katex/fonts/KaTeX_Main-Regular.woff2` exists. (katex.min.css lists woff2 first; leave the CSS untouched.)

- [ ] **Step 7: Run** `npx vitest run` → all PASS. Then `npm run build && diff -r <scratch>/content-before content` → no output (byte-identical).

- [ ] **Step 8: CSS + docs.** `assets/styles.css`: `.math-display { overflow-x: auto; overflow-y: hidden; margin: 0.75rem 0; }`. content-format SKILL.md: a "Math" subsection under "Markdown inside blocks": inline/display syntax, the Pandoc rule with the `$5` example, `\$` for a literal dollar, works in every Markdown surface incl. MCQ options/hints/recall, **not** in stepper notes or diagram labels, a TeX typo fails the build.

- [ ] **Step 9: Commit** `git add package.json package-lock.json scripts/vendor.mjs scripts/build.mjs assets/vendor/katex assets/vendor/VERSIONS.json assets/styles.css tests/math.test.mjs tests/fixtures/lesson-src.expected.html .claude/skills/content-format/SKILL.md && git commit -m "math: KaTeX at build time in any prose"`

---

### Task 2: The `::: plot` block in the build

**Files:**
- Create: `assets/runtime/plot-spec.js`
- Modify: `scripts/build.mjs` (`BLOCK_TYPES`, `DEFAULT_TAGS`, new `case "plot"`), `assets/runtime/boot.js` (`BLOCK_TYPES` export only gains `plot` through `WIDGETS` in Task 5; nothing here), `.claude/skills/content-format/SKILL.md`
- Test: `tests/plot-spec.test.mjs`

**Interfaces:**
- Produces (all pure, no DOM, importable from node and browser), in `assets/runtime/plot-spec.js`:
  - `export const PLOT_KEYS = ["x", "y", "points", "fns", "params", "residuals", "readouts"]`
  - `export function plotSpecErrors(spec: object): string[]`: structural problems, empty when fine.
  - `export function compilePlot(spec): { names: string[], fns: Array<(x: number, vals: number[]) => number>, readouts: Array<{ label: string, f: (vals: number[]) => number }> }`: `names` = param names in spec order; throws `SyntaxError` naming the bad string.
  - `export function plotEvalErrors(spec, compiled): string[]`: evaluates at initial values.
  - `export function formatReadout(n: number): string`: `toFixed(3)` with trailing zeros and a trailing `.` trimmed (`0.5`, `2`, `-1.234`).
- Produces in `build.mjs`: `BLOCK_TYPES` includes `"plot"`; `DEFAULT_TAGS.plot = "Explore"`. Rendered block: `<section class="block" data-block="plot" id="<id>">` + tag + `<p class="caption">…</p>` (if prose) + `<script type="application/json">spec</script>`.

- [ ] **Step 1: Write failing tests** in `tests/plot-spec.test.mjs`. `REG` = the regression spec from the spec §2.
  - `plotSpecErrors(REG)` → `[]`.
  - unknown key `{...REG, zoom: true}` → one error containing `unknown key "zoom"`.
  - `x: [5, 1]` → error containing `"x" must be [min, max] with min < max`.
  - no `points` and no `fns` → error containing `draws nothing`.
  - param named `x` or `points` or `"1a"` → error containing `not a valid param name`.
  - param `value` outside `[min, max]` or `step <= 0` → error naming the param.
  - `compilePlot(REG).fns[0](2, [0.5, 0])` → `1`; `readouts[0].f([1, 0])` ≈ mean of `(y - x)^2` over REG points.
  - `compilePlot` with `fn: "m * x +"` throws, message contains `m * x +`.
  - `plotEvalErrors` with readout `"mm * 2"` → error containing `mm is not defined`; readout `"'a'"` → `not a finite number`; readout `"0/0"` → `not a finite number`.
  - `plotEvalErrors` with `fn: "1 / x"` and `x: [0, 4]` → `[]` (finite at most samples); `fn: "0/0"` → error containing `never finite`.
  - `formatReadout(0.5)` → `"0.5"`, `formatReadout(2)` → `"2"`, `formatReadout(1.23456)` → `"1.235"`.
  - build: `renderLesson` with a `::: plot #03` holding REG and a caption `Move $m$.` → contains `data-block="plot" id="x1a-03"`, `<div class="tag">Explore</div>`, `class="caption"` with `katex`, and the JSON parses back to REG.
  - build: plot with readout `"typo"` throws with `#03 plot:` and `typo is not defined` and the block's line.
  - build: plot with two `json` fences, or none → throws (`more than one` / `needs a`).

- [ ] **Step 2: Run** `npx vitest run tests/plot-spec.test.mjs` → FAIL (module missing).

- [ ] **Step 3: Implement `assets/runtime/plot-spec.js`.** Compile with `new Function("x", ...names, \`return (${fn});\`)` and `new Function("points", ...names, \`return (${expr});\`)`; `points` bound from the spec (default `[]`). Evaluation: each fn at 9 evenly spaced `x` from `x[0]` to `x[1]` with initial values; error if a call throws (message `fns[i] "<fn>": <err.message>`) or if no sample is finite (`never finite on the x range`); each readout once, error if it throws or `!Number.isFinite(result)` (`readouts[i] "<label>": not a finite number`). Param name rule: `/^[A-Za-z_$][\w$]*$/`, not `x`/`points`. Header comment: "a plot spec is code: fn/expr run through new Function".

- [ ] **Step 4: Implement `case "plot"` in `build.mjs`:** `import { plotSpecErrors, compilePlot, plotEvalErrors } from "../assets/runtime/plot-spec.js"`; `spec = json(one("json", true))`; first structural error → `fail(...)`; `compilePlot` throw → `fail(e.message)`; first eval error → `fail(...)`; `inner = tag + (rest.trim() ? \`<p class="caption">${inline(rest)}</p>\n\` : "") + script(spec)`. Add `"plot"` to `BLOCK_TYPES` and `plot: "Explore"` to `DEFAULT_TAGS`.

- [ ] **Step 5: Run** `npx vitest run` → all PASS (incl. Task 1's byte-identity test).

- [ ] **Step 6: Docs.** content-format SKILL.md: a `### plot: a chart the learner can move` section with the spec §2 example, the key table, "the prose before the fence is the caption", "a plot spec is code (`new Function`); keep it to expressions", and that the build runs every `fn`/`expr` once.

- [ ] **Step 7: Commit** `git add assets/runtime/plot-spec.js scripts/build.mjs tests/plot-spec.test.mjs .claude/skills/content-format/SKILL.md && git commit -m "plot: ::: plot block, spec checked and evaluated at build time"`

---

### Task 3: validate rules

**Files:**
- Modify: `scripts/validate.mjs` (`BLOCK_TYPES` L20, visual rule L228, head checks ~L108)

**Interfaces:**
- Consumes: `KATEX_CSS` value from Task 1 (hard-code the same string or import it).

- [ ] **Step 1: Implement.** `plot` in `BLOCK_TYPES`; the visual rule becomes `counts.stepper || counts.diagram || counts.plot` and its message `"lesson has no visual (stepper, diagram or plot)"`; `case "plot"`: needs one `<script type="application/json">` child. KaTeX rule: `hasMath` = any element with class `katex` in the article, **or** any `application/json` script text containing `katex`; `hasLink` = `links.includes(KATEX_CSS)`; `hasMath && !hasLink` → E `"page has math but no KaTeX stylesheet link"`; `!hasMath && hasLink` → E `"KaTeX stylesheet linked but the page has no math"`.

- [ ] **Step 2: Verify clean:** `npm run validate` → same result as on `main` (no new errors/warnings).

- [ ] **Step 3: Verify the negative case by hand:** `sed -i 's|</article>|<span class="katex">x</span></article>|' content/dsa/foundations/d1b-binary-search.html && node scripts/validate.mjs` → error `page has math but no KaTeX stylesheet link` on that file. Then `npm run build` to restore.

- [ ] **Step 4: Commit** `git add scripts/validate.mjs && git commit -m "validate: plot block, KaTeX link only on pages with math"`

---

### Task 4: The fixture page and boot's fixture mode

**Files:**
- Create: `tests/fixtures/pages/fx1-math-plot.md`, `tests/fixtures-build.test.mjs`
- Modify: `scripts/build.mjs` (`renderLesson` body tag; new `buildFixtures`), `assets/runtime/boot.js` (L16-50), `.gitignore`, `package.json` (script)

**Interfaces:**
- Produces: `export async function buildFixtures(): Promise<{ built: number, errors: string[] }>` in `build.mjs`: renders every `tests/fixtures/pages/*.md` to `fixtures-out/<id>.html` (folder recreated each run), lesson object `{ id, title: meta.title, src: "tests/fixtures/pages/<file>", topic: { title: "Fixtures" }, fixture: true }` where `id` is the frontmatter id. Errors in the same `"<src>:<line>  <message>"` form as `build()`.
- Produces: `renderLesson` emits `<body data-lesson="…" data-level="interactive" data-fixture>` when `lesson.fixture`; unchanged otherwise.
- Produces: npm script `"fixtures": "node -e \"import('./scripts/build.mjs').then(async m => { const r = await m.buildFixtures(); r.errors.forEach(e => console.log('✗ ' + e)); process.exit(r.errors.length ? 1 : 0) })\""` (or a `--fixtures` flag on build.mjs's CLI; either, but `npm run fixtures` must exist).

- [ ] **Step 1: Write the fixture source** `tests/fixtures/pages/fx1-math-plot.md`, id `fx1`, title "Math and plot fixture":
  - `#01 concept`: inline `$\hat y_i = m x_i + b$`, a display MSE formula (spec §1 of the frontend brief), and one long display formula (≥ 1200 px wide, e.g. a sum written out with 12 terms) to prove sideways scroll.
  - `#02 plot`: the regression spec from the design §2, caption `Move $m$ and $b$ until the MSE stops falling.`
  - `#03 exercise kind=mcq`: question with math, options `- [x] $\frac{1}{n}\sum (y_i - \hat y_i)^2$` / `- [ ] $\sum \lvert y_i - \hat y_i \rvert$`, a `hint` fence with `$n$`.
  - `#04 recall`: one card whose answer contains `$\hat y$`.

- [ ] **Step 2: Write failing test** `tests/fixtures-build.test.mjs`: `await buildFixtures()` → `errors` `[]`, `built` `1`; `fixtures-out/fx1.html` contains `data-fixture`, `data-block="plot" id="fx1-02"`, the KaTeX link; and `renderLesson(SRC, lesson)` still has no `data-fixture`.

- [ ] **Step 3: Run** `npx vitest run tests/fixtures-build.test.mjs` → FAIL (`buildFixtures` not exported).

- [ ] **Step 4: Implement** `buildFixtures` and the `data-fixture` attribute; add `fixtures-out/` to `.gitignore` (under the "generated by scripts/build.mjs" comment). `npm run build` must not call `buildFixtures`.

- [ ] **Step 5: Run** `npx vitest run` → all PASS.

- [ ] **Step 6: Fixture mode in `boot.js`.** At the top of `main()`: `const fixture = "fixture" in document.body.dataset`. When set: skip `findLesson`/`neighbours`, topbar, header id line, mark-read, footer, `touchLesson`, `lessonStatus`, the J/K handler, and the `document.title` rewrite; still run Prism, widget mounting (with `ctx = { lesson: { id: document.body.dataset.lesson }, Prism }`), anchors and copy buttons. Real pages take exactly today's path. Keep the branch small: compute `lesson`/chrome only `if (!fixture)`.

- [ ] **Step 7: Verify by hand:** `npm run fixtures`, `PORT=8090 node scripts/dev.mjs &`, open `http://localhost:8090/fixtures-out/fx1.html` in headless Chrome (or `curl` it) → page loads, no `boot: body[data-lesson] does not match` error in console (check with a one-off playwright script or Task 5's smoke). Kill the server.

- [ ] **Step 8: Docs.** site-contract SKILL.md: "Fixture pages" paragraph: `tests/fixtures/pages/*.md`, `npm run fixtures`, `fixtures-out/` (gitignored, outside `content/`, not a dot-folder because the dev server refuses those), `data-fixture` boot mode, smoke always visits them. CLAUDE.md "Running": add `npm run fixtures   # build test pages (tests/fixtures/pages → fixtures-out/), smoke visits them`.

- [ ] **Step 9: Commit** `git add tests/fixtures/pages tests/fixtures-build.test.mjs scripts/build.mjs assets/runtime/boot.js .gitignore package.json .claude/skills/site-contract/SKILL.md CLAUDE.md && git commit -m "fixtures: test pages outside the manifest, boot fixture mode"`

---

### Task 5: The JSXGraph plot widget and its smoke checks

**Files:**
- Create: `assets/runtime/widgets/plot.js`, `assets/vendor/jsxgraph.js`, `assets/vendor/LICENSE-jsxgraph.txt`
- Modify: `package.json`, `scripts/vendor.mjs`, `assets/vendor/VERSIONS.json`, `assets/runtime/boot.js` (`WIDGETS`), `assets/styles.css`, `scripts/smoke.mjs`, site-contract widgets reference, `CLAUDE.md`

**Interfaces:**
- Consumes: `compilePlot`, `formatReadout` from Task 2; `buildFixtures` from Task 4.
- Produces: `export async function mount(block)` in `widgets/plot.js`. DOM contract smoke relies on: `.plot-board` (board container, contains JSXGraph's `svg`), `.plot-params input[type=range]` (one per param, `aria-label` = param name), `.plot-readouts output` (one per readout, `aria-live="polite"`, text = `formatReadout(value)`), the first function graph's SVG element carries class `plot-fn` (set via JSXGraph's `cssClass` / `highlightCssClass`, or by tagging `fn.rendNode` after create).
- Produces in `smoke.mjs`: `async function checkPlots(page, where)` → for each `section.block[data-block="plot"]`: wait for `.plot-board svg`; read readouts; for each slider focus + `ArrowRight` ×2; every readout parses to a finite number and at least one changed per slider; fails via `fail(where, …)`.

- [ ] **Step 1: Pin and vendor.** `npm install --save-dev --save-exact jsxgraph@1.14.3`. In `vendor.mjs`: esbuild `stdin: export { default } from "jsxgraph";` → `assets/vendor/jsxgraph.js`; copy its licence file (`jsxgraph/LICENSE.MIT` or the file the package ships) → `assets/vendor/LICENSE-jsxgraph.txt`; add `"jsxgraph"` to `VERSIONS.json`. `npm run vendor`; `gzip -c assets/vendor/jsxgraph.js | wc -c` ≈ 250 KB (record the number in the commit message).

- [ ] **Step 2: Write the failing smoke steps** in `smoke.mjs`, after the portal section and before lessons:
  1. `const fx = await buildFixtures()`; any error → `fail("fixtures", e)`.
  2. For each `fixtures-out/*.html` at 1100 px via `withPage`: no `.widget-error`; `.katex` count ≥ 1 and `.math-display .katex` ≥ 1; `getComputedStyle(.katex).fontFamily` includes `KaTeX_Main`; `checkPlots(page, id)`.
  3. Theme: for `light` then `dark`: set `document.documentElement.dataset.theme`, wait 150 ms, assert `getComputedStyle(.plot-fn).stroke` equals the colour of a probe element styled `color: var(--acc)`.
  4. Phone (new context 390×844): `scrollWidth ≤ 390`; every JSXGraph tick label (`.plot-board .JXGtext`) has computed `font-size` ≥ 11 px; the long formula's `.math-display` has `scrollWidth > clientWidth` (it scrolls, the page doesn't).
  5. In the lesson loop, call `checkPlots(page, l.id)` and push `plot` to the summary when any.
  Update the header comment of smoke.mjs with the fixture section.

- [ ] **Step 3: Run** `CHROME=… node scripts/smoke.mjs d1b` → FAIL on the fixture (`widget error` / no `.plot-board`).

- [ ] **Step 4: Implement `widgets/plot.js`** per spec §4: read spec from the block's JSON script; `compilePlot`; build `.plot-board` (`role="img"`, `aria-label` from `.caption` text, `id` = `${block.id}-board`), `.plot-params` (label + range + value `<span>` per param), `.plot-readouts` (`<output>` per readout); `const { default: JXG } = await import("/assets/vendor/jsxgraph.js")`; `initBoard` with `axis: true`, `showNavigation: false`, `showCopyright: false`, `pan/zoom` disabled, `keepAspectRatio: false`, bounding box padded ~7% on the low x side and ~8% on the low y side; create residual segments (if `residuals` and a first fn), `functiongraph` per fn, fixed points; all `highlight: false`, points `showInfobox: false`, `name: ""`. Colours as `var(--token)` strings per the Global Constraints table; tick label `fontSize: 11`. On slider `input`: update the value array, `board.update()`, refresh readouts. When the board's width < 420 px, use larger tick distance (builder's rule) and re-apply on resize.

- [ ] **Step 5: CSS + boot.** `boot.js`: `"plot"` in `WIDGETS`. `styles.css` `/* ---------- plot ---------- */`: `.plot-board { width: 100%; max-width: 640px; aspect-ratio: 16 / 10; background: var(--card); border: 1px solid var(--line); border-radius: 6px; }`, `.plot-board .JXGtext { font-family: var(--mono); }`, `.plot-params` / `.plot-readouts` as a wrapping flex row in `--mono`, caption like the diagram caption; add `plot` to the selectors that give diagram blocks their tag/frame styling (styles.css ~L568, L577).

- [ ] **Step 6: Run** `CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome node scripts/smoke.mjs d1b` → `fx1 ok — plot, math` and `smoke: all good`. Take light/dark screenshots at 1100 and 390 into the scratchpad and look at them; JSXGraph's tick labels must not be clipped.

- [ ] **Step 7: Docs.** site-contract widgets reference: the plot widget's DOM contract (above), JSXGraph loaded by dynamic import only on plot pages, tokens used. CLAUDE.md "Load-bearing files": add `plot` to the widgets list in the `assets/runtime/` row and `plot` to the block list in "Two sides, one format".

- [ ] **Step 8: Commit** `git add package.json package-lock.json scripts/vendor.mjs assets/vendor/jsxgraph.js assets/vendor/LICENSE-jsxgraph.txt assets/vendor/VERSIONS.json assets/runtime/widgets/plot.js assets/runtime/boot.js assets/styles.css scripts/smoke.mjs .claude/skills/site-contract CLAUDE.md && git commit -m "plot: JSXGraph widget, fixture smoke (math, plot, theme, 390px)"`

---

### Task 6: Math on the review page, then the full check

**Files:**
- Modify: `assets/runtime/ui.js`, `assets/runtime/review.js` (after `collect()`), `scripts/smoke.mjs` (review-page section), site-contract SKILL.md

**Interfaces:**
- Produces: `export function ensureKatexCss(doc = document): void` in `ui.js`: appends `<link rel="stylesheet" href="/assets/vendor/katex/katex.min.css">` to `doc.head` unless one with that href exists.

- [ ] **Step 1: Implement.** In `review.js`, after `const all = await collect();`: `if (all.some(c => /class="katex/.test(c.q + c.a))) ensureKatexCss();`. `review.html`'s generated bytes do not change.

- [ ] **Step 2: Smoke check (conditional).** In smoke's review-page step: if any `.katex` is in the deck after Start, assert `document.querySelector('link[href="/assets/vendor/katex/katex.min.css"]')` exists and `getComputedStyle(.katex).fontFamily` includes `KaTeX_Main`. Today no real card has math, so this branch doesn't run; note that in its comment.

- [ ] **Step 3: Verify by hand once:** temporarily add `$\hat y$` to one recall answer in `src/dsa/foundations/d1a-*.md`, `npm run build`, run smoke → review check runs and passes; then `git checkout src/` and rebuild. Do not commit the source change.

- [ ] **Step 4: Docs.** site-contract SKILL.md: one line under the KaTeX rule: "review.js adds the KaTeX link at runtime when a collected card has math".

- [ ] **Step 5: Full gates.** `npx vitest run` → all PASS. `CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run check` → build, validate, snippets clean and `smoke: all good`. `git status` shows no `fixtures-out/` or `content/`.

- [ ] **Step 6: Commit** `git add assets/runtime/ui.js assets/runtime/review.js scripts/smoke.mjs .claude/skills/site-contract/SKILL.md && git commit -m "review: KaTeX stylesheet when a card has math"`
