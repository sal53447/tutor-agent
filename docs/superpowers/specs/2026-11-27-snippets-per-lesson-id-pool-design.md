summary: run-snippets.mjs takes a lesson id and runs its node child processes in a pool of 4; `check` is unchanged and the add-lesson skill switches to `npm run snippets -- <id>`.

# Snippets per lesson id, run in a pool of 4 (card #21)

Short design for a small change. It is cut 3 of the #10 cost brief (`docs/briefs/2026-11-27-measure-the-cost-of-one-lesson-today/test-engineer.md`).

## Intent

Cut wall time only; token cost stays the same. An author or reviewer checking one lesson should not wait on every lesson's snippets, and the snippets runner should stop running its Node child processes one at a time (about 1.2 s per lesson today). That way the per-lesson gates stay around 8 s however big the curriculum gets.

## Goals

- `npm run snippets -- d1b` checks only lesson `d1b`. Several ids may be given.
- Up to 4 snippet child processes run at once, in single-lesson runs and full runs alike.
- The report keeps today's order (lesson by lesson, blocks in document order), and the `--json` shape doesn't change.
- `.claude/skills/add-lesson/SKILL.md` stops claiming that `npm run check -- <id>` scopes snippets. Its single-lesson recipe uses `npm run snippets -- <id>`.

## Non-goals

- `npm run check` and the `package.json` scripts. `check` stays the full pre-merge gate. A single-lesson pipeline command (`npm run lesson -- <id>`) is cut 1, a separate card.
- smoke, validate and build.
- A flag or environment variable for the pool size.

## Anti-goals

- Output that comes out in a different order or interleaved from run to run. Agents diff and quote this output.
- Losing per-snippet process isolation or the 5 s `SIGKILL` timeout.
- Breaking the documented `npm run snippets -- content/…html` path form, which the author, reviewer, content-format and site-contract docs all use.

## Approaches

- **A. Limit inside `run()`.** Picked by Pouyan. A small counter makes `run()` wait until fewer than 4 children are alive. All blocks of all selected lessons start together. Each block writes its rows into its own slot, and the slots are flattened in document order before printing. It speeds up both the single-lesson run and the full run, adds no dependency, and is about 15 lines.
- **B. Pool over lessons** (4 lessons at once, blocks one after another inside each). Rejected: a single-lesson run gains nothing, and the single-lesson run is the point of the card.
- **C. Worker threads instead of processes.** Rejected: it gives up process isolation and the hard-kill timeout that mirror the browser sandbox, to save about 50 ms per snippet.

## Decisions

- **Argument resolution** (Claude's call): a non-`--` argument equal to a manifest lesson id selects that lesson's page (`allLessons()`, `l.path`). Anything else is a file path, exactly as today. No arguments still means every lesson.
- **Unknown ids** (Claude's call): an argument that is neither a manifest id nor an existing file exits non-zero with `unknown lesson id or file: <arg>`. Today a bad path just crashes on `readFile`.
- **Pool size** (Claude's call): 4, a constant in the script. The dev server has 4 cores.
- **Fix/complete exercises:** the solution run still finishes before the starter run is judged. These are two pool turns, one after the other, inside that block's task.
- **Docs:** update the line-39 workaround in `add-lesson/SKILL.md` to `npm run build && npm run validate && npm run snippets -- <id> && npm run smoke -- <id>`, and correct line 37's comment. Add the id form to the usage header in `run-snippets.mjs` and to the `CLAUDE.md` Running block. Other docs that show the path form stay valid and are left alone.

## Left to the builder

- The exact shape of the limiter (a counter plus a waiting queue around `spawn` is enough).
- The temp-file naming already includes a random suffix, so concurrent runs don't collide. Confirm this.
- Verification: `npm run snippets` and `npm run snippets -- d1b` both give the same pass/fail lines as `main`, in the same order, and wall time before and after is recorded in the commit or PR text.
