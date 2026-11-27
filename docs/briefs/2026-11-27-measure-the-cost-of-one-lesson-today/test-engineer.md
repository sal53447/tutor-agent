summary: One add-lesson run (d1c two pointers) took 7½ min and about 0.5M cost-weighted tokens. About half of that is the orchestrator, because its 55–80k context is re-read every turn. Gates are cheap (8 s per lesson). The lesson is good: keep it.

# Card #10: what one lesson costs today (test-engineer)

## Question
What does one add-lesson pipeline run cost, in tokens and wall time per step? Where does the cost go, and what are the cheapest ways to cut it?

## How I measured
- **Where:** a lab clone, `~/lab/tutor-agent/10/clone` (HEAD e82865b), on the dev server (4 cores, 15 GB). There was one pipeline and nothing ran in parallel.
- **Lesson:** new lesson **d1c "Two pointers on arrays"**, placed after d1b.
- **Steps:** I ran the steps of `.claude/skills/add-lesson/SKILL.md` as the orchestrator. I wrote the brief and the manifest entry, then ran `content-author`, the checks, `content-reviewer`, one fix loop, a re-review and the index refresh.
- **Tokens:** summed from each agent's transcript (`message.usage`, one count per API message), split per step by timestamp.
- **"Weighted" column:** API price ratios. Fresh input counts 1, cache write 1.25, cache read 0.1, output 5. It is a guide to what hits the usage limit, not an exact meter.
- **Gate times:** each gate run on its own, 3 runs each, and the times agree within ±0.5 s.
- **Sample size:** this is n=1 for the pipeline, so treat the token numbers as ±30%.

## Per step

| Step | Who | Wall | Fresh in | Cache read | Output | **Weighted** |
|---|---|---|---|---|---|---|
| 0–1 Brief + manifest | orchestrator | ~1 min | – | – | – | in orchestrator row |
| 2 Write lesson | content-author | 2:02 | 43.5k | 179k | 15.6k | **150k** |
| 3 Checks (build, validate, snippets, smoke for d1c) | script | 0:08 | 0 | 0 | 0 | **0** |
| 4 Review | content-reviewer | 0:40 | 34.3k | 80k | 3.8k | **70k** |
| Fix loop 1 (2 SHOULDs + 2 NITs) | content-author (resumed) | 0:29 | 4.1k | 135k | 2.8k | **33k** |
| Checks again | script | 0:08 | 0 | 0 | 0 | **0** |
| Re-review | content-reviewer (resumed) | 0:25 | 6.2k | 110k | 2.3k | **30k** |
| 5 Index refresh | orchestrator, by hand | ~0:30 | – | – | – | in orchestrator row |
| Orchestrator, whole run (25 turns) | main session | – | 28.8k | 1,963k | 10.7k | **286k** (about 180k without my measuring turns, estimated) |
| **Total** | | **7:28 elapsed** (about 5 min without my measuring) | | | | **about 465–570k** |

- **Verdict:** the reviewer found nothing BLOCKING and returned two SHOULDs, both on d1c-04. One was a loophole: `slice()` followed by a brute-force loop passed the read cap. The other was a cap so tight it failed a correct solution. The author had already said in its own report that it hadn't tested the caps against wrong solutions. One fix loop closed both, and the re-review said "ship".

### Gates on their own
Times in seconds, the median of 3 runs.

| Gate | 2 lessons (before) | 3 lessons (with d1c) | d1c only |
|---|---|---|---|
| build | 0.12 | 0.12 | – |
| validate | 0.11 | 0.18 | – |
| snippets | 3.7 | 4.8 | 1.2 |
| smoke | 11.1 | 14.6 | 6.2 |
| `npm run check` | 15.2 | 19.6 | – |
| vitest | 2.3 | 2.3 | – |

- **Snippets** starts one Node process per snippet, serially, and costs about 1.2 s per lesson.
- **Smoke** costs about 2 s fixed (server, Chrome, index and review pages) plus about 4 s per lesson.
- **`npm run check -- d1c`** scopes only smoke; snippets still runs every lesson. At 50 lessons a full `check` takes about 4–5 min. The per-lesson gates stay at about 8 s.

## Where the cost goes
1. **The orchestrator, about half.**
   - It starts at 55k tokens of context: tool schemas for every MCP server (Miro, Docs, Playwright, …), the skills list and CLAUDE.md. That grows to about 80k, and every turn re-reads all of it.
   - 25 turns gave 1.96M cache-read tokens. The subagents start at about 15k.
   - Every orchestrator turn costs about 8k weighted, even when it only runs a script.
2. **Writing the lesson, about 30%.** Output tokens dominate here: 15.6k output for a 20 KB source.
3. **The review cycle, about 25%.** That is review, fix and re-review together. The fix loop and re-review together (63k) cost almost as much as the first review. They happened because the author didn't prove its own caps.
4. **Gates, about 0 tokens and 8 s.** They aren't the problem today.

## The cheapest cuts

1. **Fewer, lighter orchestrator turns.** Biggest lever. Cost: small.
   - Add one script, `npm run lesson -- d1c`, that runs build, validate, snippets and smoke for that id only and prints one line.
   - Have the author return the INDEX.md line in its report, so the index step is a paste.
   - Run the pipeline from a session without MCP servers. A lean `claude` profile for authoring would do it.
   - Expected saving: 10+ orchestrator turns, about 80–120k weighted per lesson. The MCP part is **not measured yet**; I'd measure it on the next lesson.
   - Cost to Pouyan: one small script and one Claude config profile. Both are plain to him.
2. **Make the author prove its counted caps.** Cost: one paragraph.
   - Add one paragraph to the content-format spec, or to the author brief: for each read or write cap test, run the brute-force variant, the copy-then-brute-force variant and a correct-but-wasteful variant, and report the counts.
   - This would likely have removed fix loop 1 and the re-review: about 63k weighted and 1 min, about 12% of the run.
   - Risk: none to coverage. The reviewer still checks; it just finds less.
3. **Per-lesson gate scope.** Cost: a few lines. Wall time only, no tokens.
   - Let `run-snippets.mjs` take a lesson id, and run the snippet spawns in a small pool of 4.
   - The pipeline then stays at about 8 s per lesson, however big the curriculum gets.
   - Keep the full `npm run check` before a merge.

**Not recommended yet: skipping the re-review when there is no BLOCKING finding.** It saves 30k, but here the re-review was what proved the fixed caps don't punish correct code (`a.length`, a double read). Do cut 2 first. It may make the re-review unnecessary.

## Open risks and side findings
- **Smoke cannot run on the dev server as committed.** `smoke.mjs` launches `channel: "chrome"`, and Google Chrome isn't installed. `/opt/google/chrome/chrome` and `/usr/bin/google-chrome` are both missing, so `npm run smoke` and `npm run check` fail. For this card I patched the clone to use `executablePath: process.env.SMOKE_CHROME` (the cached Playwright Chromium at `~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`). This needs its own card. The choice is a one-line env fallback, or Pouyan installs Chrome with sudo.
- **The orchestrator was my test-engineer session,** whose prelude includes the role prompt. A plain session's prelude may differ by a few k. The 286k figure also includes about 9 measuring turns, hence the ~180k estimate.
- **This is one run.** A lesson that hits a format limitation (a site-builder round) or two fix loops would cost more. I'd log tokens the same way on the next 2–3 lessons before setting a budget.

## The lesson: keep it
- **Checks:** clean (validate 0/0, snippets 7/7, smoke ok), and the reviewer's verdict is "ship".
- **My spot check:** the safe-skip proof, the stepper trace and the playground traps are correct.
- **Blocks:** 2 steppers, 6 exercises with counted read and write caps, a Python bridge and 8 recall cards.
- **Where it is:**
  - `~/lab/tutor-agent/10/clone/src/dsa/foundations/d1c-two-pointers.md`
  - the manifest line and INDEX.md line in the same clone (`git diff` there shows them)
- **Before `board lab rm`:** copy these three in. Leave `scripts/smoke.mjs` behind; it holds my lab-only Chrome patch.

## Files
- Timings: `~/lab/tutor-agent/10/timings/*.tsv`
- Token scripts: `~/lab/tutor-agent/10/usage.py` and `split.py`
- Note: `docs/agents/test-engineer/notes/lesson-cost-baseline.md`
