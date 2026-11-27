summary: Card #13 design: the build writes the lesson page's portal nav, sticky "block N of M" bar, block outline, goals header and lesson links; boot.js fills in the live parts (current block, marks, resume from a stored last block), and every block type gets its own B-A look in Source Serif 4, Inter and JetBrains Mono, with no left-border stripes.

# Lesson page: goals, block outline and block navigation (card #13)

Status: for Pouyan's review · 2026-11-28 · branch `lesson-page-goals-block-outline`

## Intent

The lesson page is where the learner spends nearly all their time, and today it gives no orientation.
The design board's weak spots ("Weak spots the artboard found", `docs/agents/pm/notes/design-boards.md`)
name four problems:
- no goals, no outline, no time and no position (A2 vs B-A)
- stepper, playground, exercise, diagram and recall all look like the same box, so nothing says "do something here"
- left-border stripes everywhere, even a stripe inside a stripe
- no character in the type

Pouyan approved direction B-A ("textbook calm") for the lesson page. The approved artboards are
https://claude.ai/artifact/K8TH83BJv8hVRGJgTvXti2, P4-Lesson and B1-Calm. Section C shows how the newer
blocks look as cards with a label and chips. This card builds that page on the token set and nav from the
portal shell card (#12, merged). It also takes over the block-restyle scope moved here from card #2.

The learner is one experienced engineer working through DSA in JavaScript. What counts as success: you open
a lesson and see what it will teach you and how long it takes. You always know where you are ("Block 5 of
18"). You can step block by block, or jump straight to a block from the outline. When you come back, the
page offers to continue where you stopped. Each block type is recognisable at a glance.

## Goals

1. Lesson pages carry the portal nav and breadcrumbs. `boot.js`'s old topbar, id line and footer go.
2. A **sticky bar** under the nav: breadcrumbs, ‹ › block buttons, "Block N of M" and a reading-position bar.
3. An **"In this lesson" outline** listing every block in reading order, with its title, the current block
   marked, and recorded results (exercise ✓/✗, playground run, stepper finished).
4. A **header** with lesson position in its module, minutes, the exercise count, the title, "After this lesson
   you can:" with the frontmatter goals, and the read tick.
5. **Previous / next lesson** cards at the end.
6. **Resume:** the last block you were on is stored. Reopening the lesson offers "Continue at block N · <title>",
   and the portal's Continue card links straight to that block.
7. **Block titles:** an optional `title="…"` on any block line, with a built fallback name when it's missing.
   d1a, d1b and d2b get titles.
8. **Block looks:** each block type gets its own container and label. No left-border stripes anywhere in
   lesson pages. Source Serif 4 for lesson headings and reading text, Inter for UI, JetBrains Mono for code.
9. `npm test` and `npm run check` are clean. Smoke still clicks every widget and also exercises the new navigation.

## Non-goals (this card)

- One-block-per-screen paging (direction C). The page is one long scroll.
- "Seen" marks for blocks you scrolled past. The outline only marks things the store records.
- The teal "calm" palette. Lesson pages use the portal's colours (decided with Pouyan, see below).
- New block types (the formula, experiment, written-answer and find-the-bug blocks in artboard section C).
  Only existing types are restyled. Card #2's other parts and the `find-the-bug` build own those.
- Review page and concept map page. "Ask the tutor" button.
- Changing what any widget does. Only its markup classes and CSS change, plus the label row (see Block looks).

## Anti-goals (a failure even if it works)

- **Numbers and marks that lie.** "Block N of M" is a reading position and is labelled as one. A ✓ means
  something was recorded (passed, run, finished), never "scrolled past".
- **Breaking progress.** Lesson ids, block ids (`d1b-17`), card keys and the v3 store stay as they are. The
  new field is additive. Existing exports still import, and stores without the field work.
- **Per-lesson hand edits.** Nothing in a lesson needs HTML. Titles are an optional source attribute.
- **Smoke losing coverage.** Every widget is still clicked, in every lesson.
- **Stripes coming back under another name.** No accent left borders, top-border accents or stripes inside
  panels. Blocks differ by container, background, label and layout.
- **Giving answers away in the outline.** Exercise titles are visible before the learner tries the exercise.
  The same rule applies as for `tag=` (educator note, card #17).

## Constraints

- Deterministic build, string-built HTML as in `build.mjs` and `portal.mjs`, no template engine, no new runtime dependency.
- Same page conventions as the portal: exactly one module script per page (`boot.js` here), and the build
  writes everything known at build time.
- Tokens from `assets/styles.css` (portal shell). Light and dark both first-class, text ≥ 4.5:1 checked by
  the existing contrast test, touch targets ≥ 44px. Works at 390px wide with no horizontal page scroll.
- Fonts self-hosted, fetched by `scripts/vendor.mjs` (SIL OFL), no Google Fonts request at runtime.
- Cost discipline (CLAUDE.md): mechanical work in scripts. The one content pass (titles) is a single
  `content-author` run.
- A parallel build is running on `find-the-bug-exercises-ai-era-as`. Don't take its ports (smoke already picks a
  free port) or its files. It will likely touch `exercise.js`, `build.mjs` and `styles.css`, so whichever of
  the two merges second rebases those files.

## Approaches considered

- **A. The build writes the page, and `boot.js` fills in the live parts. (Chosen by Pouyan.)** `build.mjs`
  writes the nav, sticky bar, outline, header and lesson cards. `boot.js` handles what depends on the learner
  or on scrolling. This matches the portal shell's approach. The validator can check the outline against the
  blocks from the file alone. Trade-off: chrome code moves from `boot.js` into the build, and the lesson page
  contract and validator rules change together.
- **B. Keep the chrome in the browser.** `boot.js` builds nav, outline and bar from the DOM. Less code moves,
  but the validator can't see the outline, the page reflows after load, and the nav that `portal.mjs` already
  renders would be duplicated.
- **C. A template library.** Ruled out by the portal card (no new dependency, no second way to write HTML).

## Decisions made with Pouyan (2026-11-28)

| question | decision |
|---|---|
| How the page moves | **A.** One long scroll. A sticky bar holds ‹ ›, "Block N of M" and the bar. The outline marks the current block. Previous/next lesson at the end. |
| Names in the outline | **B.** Optional `title="…"` on the block line, separate from `tag=`, with a built fallback. A `content-author` pass titles d1a, d1b, d2b. |
| What the lesson remembers | **B.** Store the last block you were on (`lessons[id].at`). Offer to resume. The portal Continue card links to that block. Marks only for recorded results. |
| Type and colour | **A.** Portal colours on every page. Source Serif 4 for lesson headings and reading text, Inter for UI, JetBrains Mono for code. |
| Looks for blocks B-A didn't draw | **A.** Rules written into this design (Block looks). The builder draws them from the approved B-A pieces, with no extra artboard. |
| Build approach | **A** (above). |

## Design

### 1. Page layout

```
Tutor   [Courses]  Review · 3 due   Progress                                Theme
──────────────────────────────────────────────────────────────────────────────────
Courses / DSA in JavaScript / Foundations / Binary search    ‹  Block 5 of 18  ›  ▓▓▓░░░   ← sticky
──────────────────────────────────────────────────────────────────────────────────
IN THIS LESSON              LESSON 2 OF 2 · ABOUT 25 MIN · 6 EXERCISES
 1 Throw away half…         Binary search and its invariant                (serif, 44px)
 2 Watch it run             After this lesson you can:
 3 Try it: break the loop    • Write an exact-match binary search…
 4 Lower bound…             [ ] Mark as read
→5 Watch it run: lower b.   Continue at block 5 · Watch it run: lower bound   [Jump]   (only when stored)
 …                          ─────────────────────────────────────────
 8 ✓ Predict the output     <blocks…>
 9 ✗ Fix the loop
 …                          ┌ Previous lesson ──┐  ┌ Next lesson ─────────┐
(sticky on wide screens)    │ Big-O by count…   │  │ Two pointers         │
                            └───────────────────┘  └──────────────────────┘
```

Structure of the generated `<body>`, top to bottom:

1. `nav.site-nav` from `portal.mjs`'s `renderNav(site, "courses")`. The theme toggle and the `nav-due` chip
   are filled as on portal pages (see §6).
2. `div.lesson-bar` (sticky, `top: 0`): breadcrumbs `Courses / <course> / <module> / <lesson title>` (all
   but the last are links), then `button` ‹ (aria-label "Previous block"), the text "Block N of M"
   (`data-part="pos"`, `aria-live="polite"`), `button` › ("Next block"), and a bar
   (`role="progressbar"`, aria-label "Reading position"). The nav itself is not sticky, only this bar.
3. `div.lesson-layout`, two columns on wide screens:
   - `nav.lesson-outline[aria-label="In this lesson"]`: label "In this lesson", then an `<ol>` with one `<li><a
     href="#<blockId>">` per block in reading order. The column is sticky below the bar and scrolls on its own
     if taller than the screen.
   - `article.lesson`: `header`, then the blocks, unchanged in id and order.
4. `nav.lesson-pager[aria-label="Lessons"]` after the article: previous and next lesson cards ("Previous
   lesson" / "Next lesson" + title), from `neighbours(id)` across modules and courses. At either end of the
   curriculum the card becomes "Back to <module>" (links to the module page) instead of a disabled card.

**Phone width (< 900px, the builder can tune the breakpoint):** one column. The outline becomes a
`<details>` "In this lesson (18)" above the header, collapsed. The bar's breadcrumbs shrink to the course
name, and ‹ N of M › and the bar stay. The pager cards stack.

### 2. Header

- Label line (Inter, uppercase, dim): `Lesson n of N · about X min · K exercises`. n/N is the lesson's position
  in its module, X the manifest `minutes`, K the number of exercise blocks. A count of 0 is left out. The
  exercise part is a slot (`data-part="exercises"`): once the learner has attempted any exercise, `boot.js`
  replaces it with "P of K exercises passed" (today's counter, which used to sit on the removed id line).
- `h1` (serif): the lesson title.
- "After this lesson you can:" and the frontmatter `goals` as a list, rendered with math, because lesson
  pages load KaTeX when needed. The whole part is left out when a lesson has no goals.
- The "Mark as read" checkbox (same behaviour as today, now in the generated HTML; `boot.js` wires it).
- A `div.resume` slot, `hidden` in the HTML; `boot.js` shows it (see §5).

### 3. Block numbers and names

- **Number** = position in reading order, 1..M. Source numbers (`#17` after `#09` in d1b) aren't shown. Ids don't change.
- **Name**, in order of preference:
  1. `title="…"` on the block line (any type, concept included). Rendered as inline Markdown without math, the
     same as goals on portal pages, because the outline is also read as plain text.
  2. Concept: the text of its first `##` (or `###`) heading.
  3. Exercise: the kind in words: `predict` → "Predict the output", `fix` → "Fix the code", `complete` →
     "Complete the function", `mcq` → "Pick the answer".
  4. Recall: "Recall cards (N)".
  5. Any other block: its label (`tag=` or the type default: "Step through", "Try it", "Mechanism",
     "Explore", "Python bridge", "Code review"). A concept without a heading becomes "Reading".
- Duplicated fallback names are allowed. The number tells them apart.
- In the block itself, a `title=` on a non-concept block is shown as the block's heading (`h3`) under the label
  row. A concept block keeps its own `##`. A concept block with a `title=` uses it for the outline only, so its
  heading isn't duplicated.
- The build rejects an empty `title=""` (source error). The content-format spec says titles are visible before
  the learner starts, so an exercise title must not name the bug or the pattern ("Fix the loop", not "Fix the
  lo = mid infinite loop").
- `lessonFacts()` gains `outline: [{ id, n, name, type }]`. It feeds the build and, through `portal-data`, the
  resume name on the portal Continue card.

### 4. Block looks

Common rules:
- **No left-border stripes** in lesson CSS: blocks, callouts, `.st-note`, `.ex-tests li` and the active stepper
  line (which keeps only its background tint). Nothing replaces them with another accent border.
- **Label row** on every block except concept (one `div.block-label` as the block's first child, replacing `.tag`; `validate.mjs` and `plot.js`'s `:scope > .tag` anchor move to it): `Block N · <label>` in Inter 12px, 600, uppercase,
  letter-spaced. It uses the accent colour for interactive blocks (stepper, diagram, plot, playground, exercise,
  recall) and dim for bridge and review. The row can carry chips on the right (kind, status, card count). It
  replaces today's `.tag` div. The label text stays the `tag=` or default value.
- Widget buttons use the portal button style: min-height 44px, radius 8, a primary in accent. Text glyphs used
  as icons (◀ ▶ ↺) become inline stroke SVGs with `aria-label`s.
- Reading text (concept, bridge and review prose, stepper notes, exercise prompts) is Source Serif 4. Widget
  chrome (buttons, labels, outputs, test lists) is Inter. Code is JetBrains Mono. Code blocks and editors stay
  dark in both themes (`--code-bg`), as on the portal.

Per type:

| type | container | details |
|---|---|---|
| concept | none: plain reading text | serif 19px / 1.7, measure ≈ 68ch; `h2` serif 28px 600, `h3` 22px |
| bridge | tinted panel: `--acc-soft` background, radius 12, no border | label "Python bridge" (or `tag=`) |
| review | sunk panel: `--sunk` background, radius 12 | label in dim; list items as today |
| callouts (`py`, `warn`, `good`, `bad`, `review`) | soft tinted background per kind (the matching `*-soft` token), radius 8 | the kind's tag stays coloured text; no stripe |
| stepper | figure: hairline rules above and below, no box (B-A) | array cells as P4 (`.n-cell` look, mark = accent fill, out = dashed sunk); controls row Back / **Next step** / Play / Restart, then the mono meta "step 3 of 10 · x = 2" on the right; note in serif 17px |
| diagram, plot | the same figure treatment | caption in dim Inter 14px under the drawing |
| playground | card: `--card` background, 1px `--line` border, radius 12 | label "Try it" + chip "Runs in the page"; dark editor; Run (primary) / Reset; output panel `--sunk` with a status chip (ok / error) |
| exercise | card, as playground | the common label row ("Block 9 · Exercise", or `tag=`) holds the kind chip and status chip on its right; under it one `h3`: "Practice k: <title or fallback name>" (k = the exercise's order among exercises). Status chip: "Not yet" (dim), "✗ N tries" (bad), "✓ Passed" (ok). A passed exercise's card border turns `--ok` (whole border, 1px → 2px). Test list ✓/✗ glyphs in ok/bad, no stripes. Hints and solution in sunk panels |
| recall | flash card: card with a stacked edge (two offset shadows, no extra borders), max-width ≈ 560px, centred | label row "Recall · 8 cards"; question serif 20px centred; "1 / 8" mono; Show answer (primary), then Again / Good |

The status chips need the existing ok/bad/warn soft tokens from the portal only. New tokens are added only
if a pair fails the contrast test, and they get added to it.

### 5. Live parts (`boot.js`)

`boot.js` stops building chrome. It:
- applies the theme and wires the nav's `theme` slot and `nav-due` chip, using the same functions as
  `portal.js` (moved into a shared module if needed, so they aren't copied). The due count needs the
  curriculum's recall card keys, so each lesson page carries a small `<script type="application/json"
  id="lesson-data">` with `cardKeys` (all lessons) and this lesson's `outline`. The build already computes facts
  for every lesson on every run. After a partial `build -- <id>`, other lesson pages keep their older key list
  until the next full build, which is acceptable for a nav chip;
- mounts widgets, Prism, copy buttons and heading anchors as today;
- **tracks the current block:** the last block whose top has passed a line just below the sticky bar
  (IntersectionObserver or a scroll handler, builder's choice). Before block 1 reaches that line, the bar
  reads "18 blocks" and the bar is empty. After that it reads "Block N of M", the bar fills N/M, and the
  outline entry gets `aria-current="location"` and the arrow style;
- **‹ ›** scroll to the previous/next block's top (smooth unless `prefers-reduced-motion`) and are disabled at
  the ends. Blocks get `scroll-margin-top` equal to the bar's height, so hash links and outline jumps land
  below the bar;
- **keys:** J / → next block, K / ← previous block, ignored inside inputs, editors and focused widgets (the same
  exclusion list as today, which covers the stepper's own arrow keys). Lesson-to-lesson keys go away;
- **outline marks** from the store: exercise ✓ (passed) or ✗ (attempts > 0, not passed), playground and
  stepper ✓ (recorded). Updated live when a widget records a result (a small event `boot.js` listens for,
  e.g. `block-recorded` dispatched by `recordBlock`'s callers, or re-read on change: builder's choice);
- **stores the position:** when the current block changes, `setPosition(id, blockId)` writes `lessons[id].at`
  (throttled, at most about once a second). Fixture pages don't write (as today). **While a resume offer is
  open, nothing is written**, so a quick scroll from the top can't overwrite the stored block. Writing starts
  again once the offer is answered: Jump, "Start from the top" (dismiss), or the learner reaching the stored
  block on their own;
- **resume offer:** on load, if `lessons[id].at` is a block of this page other than the first, and the URL has
  no hash, show the `.resume` line: "Continue at block N · <name>" with "Jump" and "Start from the top". It
  never scrolls by itself. It hides when either button is used or the learner reaches that block. Scrolling
  past it doesn't answer it: it stays in the header, unanswered, and writes stay paused;
- the read tick and the exercise counter text keep their behaviour, now writing into the generated header.

### 6. Progress and portal

- `progress.js`: `lessons[id].at` (block id string, optional) and `setPosition(id, blockId)`. `normalize()`
  leaves it alone, and import/export carry it. No version bump: the field is additive and readers treat it as
  absent when missing.
- `stats.js` `continueTarget` also returns `at` when the target lesson has one. `portal.js` links the
  Continue card to `<lesson path>#<at>` and adds "· block N" from `portal-data`'s outline. Without `at` the link
  is the plain lesson path, as today.

### 7. Fonts and tokens

- Source Serif 4: 400, 600 and italic 400, latin woff2, added to `scripts/vendor.mjs` with Inter and
  JetBrains Mono, and `@font-face` in `styles.css`. Token `--serif` next to `--sans` and `--mono`.
- Lesson CSS moves off the old alias names (`--fg`, `--fg-faint`, `--tip-*`, …) to the portal tokens where it
  is rewritten. Old aliases stay for anything not rewritten on this card (review page).
- Literal colours left in lesson and widget CSS become tokens. The stepper's SVG fills use tokens, so its light
  theme is right.

### 8. Fixture pages

Fixture pages (`tests/fixtures/pages`, `data-fixture`) get the new block looks, the outline and the sticky
bar, so smoke checks those on them too. They get no site nav, breadcrumb links or lesson pager (they have no
manifest entry), and they don't store a position.

### 9. Content: titles for the three lessons

After the renderer supports `title=`, one `content-author` run adds titles to every non-concept block of d1a,
d1b and d2b, following the giveaway rule. Builds and checks run after it. This is a content change only, not a
full lesson review. `INDEX.md` doesn't change (titles aren't in it).

### 10. Gates

- **`validate.mjs`**, lesson page contract:
  - one `nav.site-nav` with `aria-current` on Courses;
  - `div.lesson-bar` with breadcrumbs linking the course and module pages, ‹ › buttons and a position element
    whose text ends "of M" (or "M blocks") with M = the block count;
  - `nav.lesson-outline` with exactly one link per block, in article order, `href="#<blockId>"`;
  - the header's goals list has as many items as the frontmatter `goals`;
  - `nav.lesson-pager` links match `neighbours()` (or the module page at an end);
  - exactly one module script (`boot.js`), as today;
  - the old rule that forbids `topbar`, `lesson-footer`, `lesson-id` and `mark-done` classes in generated HTML
    changes: those old chrome classes stay forbidden, and the new chrome is required;
  - no `border-left` with a non-zero width in lesson-scoped rules of `styles.css` (a simple text check), so
    stripes can't creep back.
- **`smoke.mjs`**, per lesson, in addition to clicking every widget as today (it now waits for the outline
  instead of `footer.lesson-footer`):
  - › moves the position from "Block 1" to "Block 2" and the outline's current entry follows;
  - clicking outline entry N shows "Block N";
  - J and K move one block;
  - after the exercise clicks, the outline shows ✓ on the passed exercises;
  - a seeded `at` shows the resume line, and Jump lands on that block;
  - both themes, no console errors;
  - at 390px: no horizontal scroll, outline collapsed, bar visible.
  - Portal: with seeded `at`, the Continue card's link ends in `#<at>`.
- **vitest:**
  - outline names (title, heading, kind, label fallbacks) and numbering;
  - `title=` errors and escaping;
  - lesson header and pager strings;
  - `setPosition` and import/export with and without `at`;
  - `continueTarget` with `at`;
  - the golden page `tests/fixtures/lesson-src.expected.html` regenerated;
  - the contrast test over any new token pair.
- Done = `npm test` and `npm run check` (with `CHROME=` on this server) clean, with titles in all three lessons.

### 11. Docs to update

- `content-format` skill: `title=`, the fallback, and the giveaway rule.
- `site-contract` skill: the lesson page contract is now build-rendered chrome, `boot.js`'s new duties, the
  position field, the gates.
- `references/widgets.md` where markup classes change.
- CLAUDE.md's "Load-bearing files" row for `assets/runtime/` (`boot.js` description).

## Left to the builder

- Exact CSS within the rules above and the B-A artboards: spacing, the breakpoint, the stacked-card shadow,
  chip copy.
- Current-block detection method, throttling, and how outline marks hear about new results.
- Whether nav theme/due wiring moves into a shared module or `boot.js` imports it from `portal.js`.
- Class names for the new chrome, within "validate can find them".
- Order of work and commits. The content-author titles pass comes after the renderer and before the final `check`.

## Calls I made (not discussed; Pouyan to check)

1. The nav is not sticky; only the lesson bar under it is. This keeps more of the screen for reading.
2. Before the first block, the bar reads "18 blocks" instead of "Block 1 of 18".
3. Every block gets its own outline entry, with no grouping of exercise runs into "Practice (4)". ‹ › and
   "Block N" step through every block, so the outline matches them one to one.
4. Concept blocks with a `title=` use it in the outline only; their `##` stays the visible heading.
5. Exercise fallback names are the kind in words; exercises are headed "Practice k" by order among exercises.
6. Steppers count as ✓ in the outline when finished (the store already records that), next to exercises and playgrounds.
7. The resume line never auto-scrolls, and is not shown when the URL has a hash (an outline or portal link already chose the block).
8. J/K and arrow keys move between blocks, no longer between lessons.
9. At either end of the curriculum the pager shows "Back to <module>" instead of a disabled card.
10. Fixture pages get the outline and bar but no nav or pager.
11. A text check in `validate` keeps left-border stripes out of lesson CSS.
12. The titles pass is one `content-author` run, not a full add-lesson review.
13. While the resume offer is open, the position isn't written. The offer gets a "Start from the top" button
    next to Jump. The stored block stays "the last block you were on", not "the furthest".
14. Exercises have a single label row (with the kind and status chips), then one heading "Practice k: <name>".
15. Lesson pages embed a small `#lesson-data` (all card keys + this outline) so the nav's due chip matches the portal.
16. "K exercises" in the header label becomes "P of K exercises passed" once any exercise is attempted.
