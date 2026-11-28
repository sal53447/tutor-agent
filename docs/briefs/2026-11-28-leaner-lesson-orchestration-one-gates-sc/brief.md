summary: Cut 1 from #10. One `npm run lesson -- <id>` gates script, the author hands back its INDEX.md line, and a way to start the authoring session without MCP servers, measured. Target: 80–120k weighted tokens less per lesson.

# Leaner lesson orchestration: one gates script and an MCP-free profile (#20)

Advisor files: none. This card had no R&D round. It rests on the measured baseline from card #10:
[#10 brief](../2026-11-27-measure-the-cost-of-one-lesson-today/brief.md) and
[test-engineer's findings](../2026-11-27-measure-the-cost-of-one-lesson-today/test-engineer.md#the-cheapest-cuts).

## Why

One add-lesson run costs about **0.5M weighted tokens**. About half of that is the orchestrator:
it starts at **55k of context** (every MCP tool schema, the skills list, CLAUDE.md), grows to 80k,
and re-reads all of it on each of its ~25 turns. That is about 8k weighted per turn, even when the
turn only runs a script ([where the cost goes](../2026-11-27-measure-the-cost-of-one-lesson-today/test-engineer.md#where-the-cost-goes)).
So the fix is fewer turns and a smaller starting context.

## Scope: three pieces

1. **`npm run lesson -- <id>`**: one command that runs build, validate, snippets and smoke for that
   lesson id only. It prints one short summary line per gate and exits non-zero on any failure.
   Today `npm run check -- <id>` scopes only smoke. Card #21 (done) taught `run-snippets.mjs` to
   take a lesson id; reuse that. Smoke on dev needs `CHROME=<path>`
   (see CLAUDE.md); the script passes the env through and does not hard-code a path.
   The add-lesson skill's checks step uses this command in place of the separate ones.
2. **The author returns its INDEX.md line.** The `content-author` report ends with the finished
   INDEX.md entry for the lesson (same shape as the `curriculum-indexer` writes). The orchestrator
   pastes it, and runs the indexer only when the author's line is missing or the section is new.
   Change `.claude/agents/content-author.md` and `.claude/skills/add-lesson/SKILL.md` step 5.
3. **An MCP-free start for authoring.** A documented way to start the add-lesson session without
   MCP servers (local ones and the claude.ai connectors such as Miro, Docs, Gmail). For example a
   small wrapper or a profile using Claude Code's own options (`--strict-mcp-config` with an empty
   MCP config, or a separate config dir). Pick the plainest option that really removes them;
   the builder checks which options exist in the installed `claude` version.
   **Measure it:** the session's starting context with and without (`/context`, or the
   first-turn usage in the transcript), and write the two numbers into the design or the PR.
   That number is what #10 left unmeasured.

Pouyan doesn't know Claude Code's MCP config options well. Keep the result to one command or one
alias, and explain it in two lines in CLAUDE.md "Running".

## Out of scope

- Cut 2 (author proves its counted caps) and anything in the reviewer loop.
- Re-measuring a whole lesson run. That comes on the next real lesson, against the #10 baseline.
- Changing the gates themselves (validate rules, smoke behaviour).

## Done when

- `npm run lesson -- d1b` (and one other lesson) runs all four gates for that lesson only, prints
  one line each, and fails with a clear message on an unknown id.
- The add-lesson skill and the content-author agent describe the new checks step and the INDEX line.
- The MCP-free start is in CLAUDE.md with the measured before/after starting context.
- `npm test` and `npm run check` stay green.

## Open

- The 80–120k saving is an estimate from n=1. The real figure comes from the next lesson run.
