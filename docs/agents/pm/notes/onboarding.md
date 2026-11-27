summary: What tutor-agent is, how it runs and is tested, the team and why, and the open points at onboarding (2026-11-26).

# Onboarding: tutor-agent

## What it is
An interactive learning platform for one experienced engineer with a Python background. Current
topic: data structures & algorithms, taught in JavaScript. Lessons are Markdown sources
(`src/<topic>/<section>/<id>-<slug>.md`, frontmatter + `::: <type> #NN` blocks) that
`scripts/build.mjs` renders into browser pages (`content/`, gitignored) with steppers, diagrams,
runnable playgrounds, graded exercises and recall cards. The registry is `assets/manifest.js`.
Two pilot lessons so far (d1a Big-O, d1b binary search). The repo's `CLAUDE.md` is the source of
truth; read it first.

## Branch
- The project is on **`main`**. On 2026-11-27 `dsa-platform` was fast-forwarded into `main` and deleted, both locally and on GitHub (Pouyan). No other branches exist.
- `main` still holds the first version: 53 static HTML lessons on JS/TS/Express/React/Next.js. On
  `dsa-platform` they sit in `archive/` and are out of the build. Don't revive them unless asked.
- The repo is **public** on GitHub, by Pouyan's choice. Keep secrets and personal data out.

## Run and test
- `npm install`, then `npm run dev` (build --watch + http://localhost:8080).
- `npm run check`: build + validate + snippets + smoke (real Chrome at `/usr/bin/google-chrome`).
- `npm test`: vitest.
- Definition of done for a lesson: `npm run check` clean, `content-reviewer` no BLOCKING findings,
  `INDEX.md` refreshed.

## Cost rules (from the repo's CLAUDE.md)
On 2026-10-22, 14 parallel lesson pipelines hit the usage limit. Since then: pilot one lesson and
report its token cost before scaling; at most 3 lesson pipelines at once, and only after asking;
scripts, not agents, for mechanical work; agents read `.md` sources, not generated HTML.

## Team
- pm: runs the board.
- frontend: the browser runtime and widgets (`assets/runtime/`), styles, the renderer's HTML.
- test-engineer: the gates (validate, snippets, smoke in real Chrome) and vitest; their speed
  matters once lessons scale.
- educator (new role, 2026-11-26): teaching quality, meaning learning goals, lesson design,
  exercises, the fit for a Python engineer.

The repo's own agents (`content-author`, `content-reviewer`, `site-builder`, `tutor`) and skills
(`content-format`, `site-contract`, `add-lesson`, `curriculum-indexer`, `study`) stay in the repo.
They do the work inside a build; they are not board roles.

## Rules
None added by Pouyan at onboarding.

## Open points
- Branches: only `main` (2026-11-27).
- Only two pilot lessons; the curriculum plan beyond them is not on the board yet.
