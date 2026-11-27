summary: Card #20. Adds one `npm run lesson -- <id>` command that runs all four gates and prints a line per gate, and has the content-author return its INDEX.md line. A measurement showed that dropping MCP servers saves only 1.7k of a 38.7k starting context, so no MCP-free wrapper gets built.

# Leaner lesson orchestration (#20): design

Input: [brief](../../briefs/2026-11-28-leaner-lesson-orchestration-one-gates-sc/brief.md), which rests on
the [#10 baseline](../../briefs/2026-11-27-measure-the-cost-of-one-lesson-today/test-engineer.md).
Size: a small change. It is one new script and edits to two prompt files and CLAUDE.md.

## Why

An add-lesson run costs about 0.5M weighted tokens. About half of that is the orchestrator, which re-reads
its whole context on each of its ~25 turns (about 8k weighted per turn, even when a turn only runs a script).
The cut is to **take turns away from the orchestrator**: one command for the gates, and an index
step that is a paste. The card's estimate is 80–120k weighted saved per lesson. That number is n=1; the
real figure comes from the next lesson run, measured against the #10 baseline.

## Goals

1. `npm run lesson -- <id>` runs build, validate, snippets and smoke for that lesson only, prints one
   line per gate, and exits non-zero on any failure or on an unknown id.
2. The `content-author` report ends with the lesson's finished INDEX.md line, and add-lesson step 5
   pastes it instead of running the indexer.
3. The MCP question is answered with a measurement (below) and recorded.

## Non-goals

- No change to the gates themselves: validate rules, snippets and smoke behaviour stay as they are.
- No MCP-free wrapper, alias or profile (decided after the measurement, see below).
- No change to plugins, skills or the agents list, even though they are the larger part of the start.
- Cut 2 (the author proves its counted caps) and anything in the reviewer loop.
- No re-measurement of a whole lesson run.

## Anti-goals

- The orchestrator must not see more output than it does today. A command that dumps all four gates'
  raw logs on success would defeat the purpose.
- No hard-coded Chrome path. `CHROME` passes through from the environment.

## The MCP measurement (the number #10 left open)

An interactive `claude` session (v2.1.332) in this worktree, `/context` read at the start, 2026-11-28:

| | normal | `--strict-mcp-config` (no MCP servers) |
|---|---|---|
| Starting context | **38.7k** | **37.0k** |
| MCP tools | 0.7k (65 tools, loaded on demand) | 0 |
| MCP server instructions | 1.1k | 0 |
| Skills (70) | 9.8k | 9.8k |
| Custom agents (19) | 2.2k | 2.2k |
| System tools | 16.6k | 16.6k |
| System prompt / memory files / messages | 3.1k / 4.0k / 1.3k | same |

- **Dropping the 7 MCP servers saves about 1.7k tokens of starting context.** That is about 4k weighted
  per lesson over 25 turns, or about 1% of a run. Claude Code now lists MCP tools by name and loads their
  schemas only on use, so they no longer cost much at the start.
- The 7 servers are the claude.ai connectors (Claude Docs, Miro, Google Drive, Google Calendar, Gmail)
  and two plugin servers (easel, claude-platform docs). `--strict-mcp-config` with no `--mcp-config`
  does remove all of them, connectors included.
- The #10 orchestrator started at 55k because it ran under the test-engineer role prompt. The Playwright
  plugin, which was active then, is now disabled in this project. A plain session starts at about 39k.
- A `claude -p` run showed the same thing: 34.0k with or without MCP servers.
- **Decision (Pouyan):** don't build the wrapper. Record the numbers here, in the PR and in one line
  in CLAUDE.md "Running".
- If the start ever needs to shrink further, the larger items are skills (9.8k) and agents (2.2k).
  That would be a separate card.

## Approaches considered

**Gates command**
- **A. Chosen: a small Node script, `scripts/lesson.mjs`.** It runs the existing gate scripts as child
  processes and summarises them. The gates stay untouched, and it controls exactly what the orchestrator sees.
- B. An npm `&&` chain like today's `check`. It can't map the id to the file path validate needs, can't
  print one line per gate, and streams every gate's raw output.
- C. Refactor the gates into importable functions. This is cleaner, but it rewrites all four gates, which
  is out of scope.

**MCP-free start**
- A wrapper `scripts/claude-lean` (`claude --strict-mcp-config "$@"`) was chosen first, then dropped after
  the measurement. An alias in `~/.zshrc` (outside the repo) and a separate Claude config dir (its own
  login, drifting settings) were rejected earlier.

## Design

### 1. `npm run lesson -- <id>`

- `package.json`: `"lesson": "node scripts/lesson.mjs"`.
- **Id check first.** Look the id up with `allLessons()` from `assets/manifest.js`. If it is unknown or
  missing, print `unknown lesson id: <id> (known: d1a, d1b, …)` and exit 2 without running any gate.
  Only one id is accepted.
- **Gates, in order**, each run as `node scripts/<gate>.mjs …` with `process.env` passed through
  (so `CHROME` reaches smoke):
  1. `build.mjs`. It always builds everything, which takes 0.12 s, so there's no scoping.
  2. `validate.mjs <lesson html path>`. validate takes file paths, and the script resolves the path from
     the manifest entry. Validate still checks manifest↔disk globally, which is cheap and correct.
  3. `run-snippets.mjs <id>`. It already takes an id (card #21).
  4. `smoke.mjs <id>`. It already takes an id and picks a free port, so it doesn't collide with other
     builds.
- **Failure policy.** If build fails, stop there, because the other gates would only report noise.
  Otherwise run all remaining gates even after a failure, so one orchestrator turn sees every failure at once.
- **Output.** One line per gate: a mark, the gate name, a short result and the time. Example:
  ```
  build     ✓  0.1s
  validate  ✓  0 errors, 0 warnings   0.2s
  snippets  ✓  7/7                   1.2s
  smoke     ✗  1 failure             6.3s
  --- smoke output ---
  <that gate's captured stdout+stderr>
  ```
  Use the gates' `--json` output where they have it (validate, snippets) to get the counts. Otherwise use
  the exit code and time. A failed gate's full captured output is printed after the summary. A passing
  gate prints nothing more.
- **Exit code:** 0 if all gates pass, 1 if any gate fails, 2 for usage errors.
- **Tests (vitest):** an unknown id gives exit 2 and the message; no id gives a usage error; and the output
  is formatted correctly for a pass and a fail. Put the summary/formatting logic in a pure function so it
  can be tested without Chrome. Then run the real command on d1b and on d2b (done criterion).

### 2. The author returns its INDEX.md line

- `.claude/agents/content-author.md`, section "Report". Add a last item: the finished INDEX.md entry for
  the lesson, one line in exactly the shape the curriculum-indexer writes
  (`- **<id> — <title>** — <1–2 sentence summary naming the vocabulary taught>`), following the
  indexer's summary rules (vocabulary test, what the learner can do, 1–2 sentences). The author reads
  those rules in `.claude/skills/curriculum-indexer/SKILL.md` § "Summary rules" (subagents have no Skill
  tool). On a revision of an existing lesson, it returns the updated line. The report cap grows from
  ≤ 12 lines to ≤ 13 lines.
- `.claude/skills/add-lesson/SKILL.md`:
  - **Step 2:** the author's report now ends with its INDEX.md line.
  - **Step 3:** replace the four-command line with `npm run lesson -- <id>`, and keep the note to run the
    full `npm run check` before a merge. Remove the now-wrong remark that snippets runs every lesson.
    State that `CHROME=<path>` is needed where Google Chrome isn't installed.
  - **Step 5:** paste the author's line into INDEX.md under its section, and update that topic's lesson
    count and minute total in the header. If the reviewer loop changed what the lesson teaches, adjust
    the line. Run the `curriculum-indexer` skill instead only when the author's line is missing, or
    the lesson opens a new section or topic.
- `CLAUDE.md` "Running": add `npm run lesson -- d1b` (all four gates for one lesson, one line each), and
  one line saying that MCP servers cost about 1.7k at startup, so turning them off isn't worth it (see
  this design).
- `.claude/skills/site-contract/SKILL.md`: if it lists the gate commands, add `npm run lesson` there too.

## Constraints

- Other builds are running in this repo: `find-the-bug-exercises-ai-era-as` (#9) and
  `lesson-page-goals-block-outline` (#13). So far both have only added their design files. #9 may later
  touch `content-author.md` or the content-format spec, so merge carefully. This build takes no fixed port:
  smoke already picks a free one.
- Done when: `npm run lesson -- d1b` and `-- d2b` print four lines, an unknown id fails clearly, the
  add-lesson skill and content-author describe the new step and the INDEX line, CLAUDE.md has the
  command and the MCP figure, and `npm test` and `npm run check` (with `CHROME=` on dev) stay green.

## Left to the builder

- The exact wording of each gate's summary line, and how to extract counts from smoke's output.
- Whether `lesson.mjs` also accepts a lesson file path (not needed, so only if it's free).
