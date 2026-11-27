# Manifest: `assets/manifest.js`

```js
export const CURRICULUM = {
  title: "…",
  topics: [
    {
      id: "dsa",                // short, stable; used in code (e.g. express-mode inference uses id "express")
      slug: "dsa",              // folder name under src/ and content/
      title: "Data structures & algorithms",
      mark: "{ }",              // optional short glyph on the course card; falls back to the title's first character
      pitch: "…",               // 1–2 sentences on the course card and page
      level: "intermediate",    // one of LEVELS: beginner | intermediate | advanced
      outcomes: ["…"],          // what the learner can do afterwards (non-empty)
      prerequisites: ["…"],     // what they need first (non-empty)
      bridge: "…",              // one line about the code and the Python bridges
      runs: "browser" | "simulated",   // what playgrounds can do; "browser" shows "Code runs in the page"
      sections: [
        { slug: "foundations", title: "Foundations", intro: "…",   // intro: one line on the module card (required)
          lessons: [
          { id: "d1b", file: "d1b-binary-search.html", title: "Binary search and its invariant", minutes: 25 },
        ]},
      ],
    },
  ],
};
```

In the UI a topic is a **course** and a section a **module**; the manifest keeps `topics` and `sections`. `desc` and `time` are gone: course time is the sum of its lessons' `minutes` (positive integers, shown as "about 1 h"), and lesson, exercise and card counts are read from the sources at build time. The validator checks `pitch`, `level`, `outcomes`, `prerequisites`, `intro` and `minutes`, and that a course slug doesn't collide with a root page (`index`, `progress`, `review`).

Derived helpers (import them, don't re-walk the tree): `courses()` (each topic with `url`, summed `minutes`, flat `lessons` and numbered `modules`), `courseOf(lessonId)`, `courseUrl(topic)`, `moduleUrl(topic, section)`, `allLessons()` (flat, ordered, each with `topic`, `section`, `path` = rendered page, `src` = source .md), `findLesson(id)`, `neighbours(id)` → `{ prev, next, index, total }`.

## Lesson ids

`<topicLetter><sectionNumber><letter>`: DSA is `d`, so `d1a`, `d1b` … in section 1, `d2a` in section 2. Ids are permanent: progress keys, block ids and `INDEX.md` entries all hang off them. A new topic picks an unused letter. Never reuse a retired id; the v1 ids `1a`…`5k` are retired (archived in `archive/`).

## Procedures

**Add a lesson**
1. Append `{ id, file, title, minutes }` to the right section (file name `<id>-<slug>.html`).
2. Create the source `src/<topic>/<section>/<id>-<slug>.md` (frontmatter + blocks, see the `content-format` skill). Never create files under `content/`, which is generated.
3. Nothing to count by hand: the course and module pages total lessons, minutes, exercises and cards themselves.
4. `npm run validate` → `curriculum-indexer` skill → `INDEX.md`.

**Move a lesson to another section / re-section a topic**
1. Edit the `sections` array (create/rename section objects; sections are just `{ slug, title, lessons }`).
2. `git mv` the source(s) so the path matches `src/<topic>/<section>/`.
3. `npm run validate` (reports every manifest↔disk mismatch) → re-index.

Nothing else changes: ids, block ids, progress, links (`boot.js` resolves prev/next from the manifest at load).

**Add a course** (a `topics[]` entry; any subject, e.g. linear algebra or SQL, only once it has its own card)
1. Add a topic object with `id`, `slug`, `title`, `mark`, `pitch`, `level`, `outcomes`, `prerequisites`, `bridge`, `runs`, and sections (each with `intro`, lessons with `minutes`). The course gets its own pages at `/content/<slug>/` automatically; pick a slug that isn't `index`, `progress` or `review`.
2. Decide `runs`: if the code can't execute in a worker (`browser`), it's `simulated` — plan for steppers, diagrams, predict/mcq, and a shim like `sim-express.js` if a tiny runtime makes playgrounds possible.
3. Prism: add the language to `scripts/vendor.mjs` **and** `CODE_LANGS` in `scripts/validate.mjs`, run `npm run vendor`.
4. If a new execution mode is needed, add it to `sandbox.js`/`harness.js` and document it in `widgets.md`.

**Retire a lesson**: remove from the manifest, delete the source, re-index. Progress entries for its id simply stop being counted.
