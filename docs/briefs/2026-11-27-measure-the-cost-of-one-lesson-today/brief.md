summary: One lesson today costs about 0.5M weighted tokens and 7½ min. Half of it is the orchestrator re-reading its own context. Three cheap cuts, a kept lesson (d1c) and a broken smoke gate on dev follow.

# Measure the cost of one lesson today (#10)

Advisor files: [test-engineer](test-engineer.md)

## Answer

One full add-lesson run (new lesson **d1c, two pointers**) cost **about 0.5M cost-weighted tokens
(±30%, n=1) and 7½ min**, about 5 min without the measuring
([test-engineer, per step](test-engineer.md#per-step)).

| Step | Weighted tokens | Wall |
|---|---|---|
| Orchestrator (25 turns, the main session) | 286k (≈180k without measuring turns) | – |
| content-author writes the lesson | 150k | 2:02 |
| content-reviewer | 70k | 0:40 |
| Fix loop + re-review | 63k | 0:54 |
| Gates (build, validate, snippets, smoke for d1c) | 0 | 0:08 each run |

"Weighted" uses API price ratios (input 1, cache write 1.25, cache read 0.1, output 5). It tracks what
hits the usage limit; it isn't an exact meter.

`npm run check` takes 19.6 s with 3 lessons and grows about 5 s per lesson (≈4–5 min at 50).
The per-lesson gates stay at about 8 s ([gates](test-engineer.md#gates-on-their-own)).

**This is the baseline later changes are judged against.**

## Where the cost goes

1. **Orchestrator, about half.** It starts at 55k context (every MCP tool schema, skills list,
   CLAUDE.md), grows to 80k, and re-reads it every turn: about 8k weighted per turn, even for a
   turn that only runs a script. Subagents start at about 15k
   ([test-engineer](test-engineer.md#where-the-cost-goes)).
2. **Writing, about 30%.** Mostly output tokens (15.6k for a 20 KB source).
3. **Review cycle, about 25%.** The fix loop exists because the author didn't test its exercise caps
   against wrong solutions; it said so itself.
4. **Gates:** no tokens, 8 s. Not a problem today.

## Recommended cuts (cheapest first by effort/return)

| # | Cut | Saves (est.) | Cost to Pouyan |
|---|---|---|---|
| 1 | Fewer, leaner orchestrator turns: one `npm run lesson -- <id>` script for the gates, author returns its INDEX.md line, run authoring from a Claude profile without MCP servers | 80–120k per lesson (MCP part **not measured**) | one small script + one config profile; both plain |
| 2 | Author proves its counted caps (brute-force, copy-then-brute-force, correct-but-wasteful variants) | ≈63k and 1 min (≈12%) | one paragraph in the content-format spec / author brief |
| 3 | Snippets take a lesson id and run in a pool of 4 | wall time only | a few lines |

Not yet: skipping the re-review. Here it was what proved the fixed caps don't punish correct code.
Do cut 2 first and see if it makes the re-review empty
([test-engineer](test-engineer.md#the-cheapest-cuts)).

## Trade-offs

- n=1 and a lesson without a site-builder round. A lesson that needs a format change or two fix
  loops costs more. Re-measure on the next 2–3 lessons before setting a budget.
- The orchestrator was the test-engineer's session (role prompt in its prelude), so a plain session
  may differ by a few k.

## Still open (each needs its own card)

1. **Smoke can't run on the dev server.** `scripts/smoke.mjs` uses `channel: "chrome"` and Google
   Chrome isn't installed, so `npm run smoke` and `npm run check` fail as committed. Choice for
   Pouyan: a one-line `SMOKE_CHROME` env fallback to the cached Playwright Chromium (builder card),
   or install Chrome with sudo ([side findings](test-engineer.md#open-risks-and-side-findings)).
2. **Bring d1c into the repo.** The lesson is good (checks clean, reviewer verdict "ship"). Copy
   `src/dsa/foundations/d1c-two-pointers.md` and the manifest + INDEX.md lines from
   `~/lab/tutor-agent/10/clone`, **not** `scripts/smoke.mjs` or `package-lock.json`. This must
   happen before `board lab rm 10`; it's project code, so a builder card. A safety copy (lesson +
   manifest/INDEX diff) is in `docs/agents/test-engineer/reports/10-artifacts/`, so it survives
   lab rm; the builder can take it from there.
3. **Cuts 1–3** above, each a card; cut 1 should also measure the MCP-free profile.

## Build scope (Pouyan, 2026-11-27)

Bring the lab lesson into the repo, nothing else. Cuts 1–3 are separate cards. Smoke on dev is
already fixed (`CHROME=<path>` in `scripts/smoke.mjs`), so item 1 above is closed.

- **Source:** `docs/agents/test-engineer/reports/10-artifacts/d1c-two-pointers.md` and
  `manifest-index.diff` there. Ignore `smoke.mjs` and `package-lock.json` from the lab.
- **New id: `d2b`, not `d1c`.** The #6 course plan
  ([educator](../2026-11-27-curriculum-research-for-one-subject/educator.md)) reserves d1c for
  "Recursion and the call stack" and d2b for "Two pointers and sliding window", module
  **M2 Hashing and linear structures**. Ids are permanent once in the manifest.
  - File: `src/dsa/<M2 section slug>/d2b-two-pointers.md`; every block id `d1c-NN` becomes `d2b-NN`.
  - Manifest: add the M2 section (title "Hashing and linear structures") after Foundations, with
    d2b as its only lesson for now. The manifest has changed since the lab diff (course metadata,
    lesson `minutes`), so write the entry in today's shape, not by applying the diff.
  - INDEX.md: the lab's line, under the new section, with the id changed.
  - Sliding window and d2a come later with the M2 lessons; don't write them now.
- **Done when:** `npm run check` is clean for d2b (with `CHROME=` on dev) and the INDEX line is in.
