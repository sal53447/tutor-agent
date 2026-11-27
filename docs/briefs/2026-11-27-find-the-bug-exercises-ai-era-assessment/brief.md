summary: Find-the-bug exercises work today with `kind=fix` plus an mcq, and no site change. Two d1b pilots are proven. A `kind=bug` widget for a written "why" is optional and goes on a later site-builder card.

# Find-the-bug exercises (AI-era assessment) (#9)

Advisor files: [educator.md](educator.md) (educator; lab report `docs/agents/educator/reports/9-find-the-bug.md`)

## Answer

**Yes, the current exercise block can do it.** The learner finds the bug and fixes it in one `kind=fix` block. A follow-up `kind=mcq` asks *why* it broke. The site needs no change ([educator.md § Answer](educator.md#answer-yes-for-find--fix-partly-for-explain)).

How one exercise is built:
- **Starter:** the AI's code, with a confident doc comment that states the wrong assumption and the AI's own checks, which pass. Below it is a line for the learner to fill in: `const counterexample = …`.
- **Test 1 (find):** the tests keep a private copy of the original code. The test passes only if the learner's input makes that copy disagree with a correct reference. Editing the visible code doesn't help.
- **Tests 2 and up (fix):** normal spec tests. Their failure messages are neutral, so they don't give the bug away.
- **Why:** an mcq whose wrong options are other real bugs from the lesson.

**Two pilots for d1b** (blocks #18–#21; full source in [educator.md § Appendix](educator.md#appendix-pilot-source-inserted-after-10-and-after-12-in-d1b)):

| blocks | the AI's code | the planted flaw | how the learner breaks it |
|---|---|---|---|
| #18 fix + #19 mcq | `firstIndexOf` | exact-match search that claims to find the "first occurrence" | `[1,2,2,2,3], 2` returns 2, the answer is 1 (`[2,2]` and `[1,2,2]` are right by luck) |
| #20 fix + #21 mcq | `isqrt` | midpoint "optimised" to `(lo+hi) >> 1` | `2**31` returns -1 and `2**32` never finishes (the AI's `10**10` check passes by luck) |

Both test skills the lesson already teaches (#07, #11, #14), now hidden in code that looks finished. They test whether the learner can transfer what they learned, not trivia.

## How it was checked

- The educator built both pilots in a lab clone. Snippets give 12 checks and 0 failures (the solution passes, the starter fails). `validate` is clean and `smoke -- d1b` passes ([educator.md § Proof](educator.md#answer-yes-for-find--fix-partly-for-explain)).
- The educator also tried other fixes. A different correct fix for #18 passes. A plausible wrong fix for #20 (`lo + ((hi-lo) >> 1)`) fails, as it should.
- **PM re-check (2026-11-27):** I ran the snippets again in `~/lab/tutor-agent/9/clone`: 12 checks, 0 failed. I also ran both AI functions in node, and the outputs match the claims: `isqrt` gives `9 10 100000 -1` and then hangs, `firstIndexOf` gives `0 1 2`.

## Trade-offs and what's weak

- **The "why" is only recognised, never written.** An mcq can be passed by ruling out wrong answers. A written explanation can't be graded automatically without an LLM ([educator.md § Gaps 1](educator.md#gaps-ranked)).
- **Nothing forces the steps in order.** The learner can fix before finding, or open "Show solution", which contains the counterexample. For one honest learner that's fine, but a "found" in the progress data means less than it looks ([Gaps 2](educator.md#gaps-ranked)).
- **The authoring pattern is fiddly:** a private copy of the original, a step guard against hangs, neutral messages. Authors will get it wrong unless `content-format` documents it ([Gaps 3–4](educator.md#gaps-ranked), [authoring rules](educator.md#authoring-rules-for-looks-ai-written-for-content-format)).
- #20 accepts `Math.floor(Math.sqrt(n))` as a fix, which #12 forbids. The educator allows it on purpose: a reviewer would accept it ([Open risks](educator.md#open-risks)).
- "Writing a counterexample is the best proof that the learner found the bug" is a judgment. No learner has tried it yet.

## Recommendation

1. **Now:** adopt the pattern. Merge the two pilots into d1b through `content-author` and gate them with `content-reviewer`. Add the pattern and the "looks AI-written" rules to `content-format`. This is about 4 blocks and 200 lines of source. Use the appendix text; don't take the clone's diff, because it also patches `scripts/smoke.mjs` to work around the missing Chrome.
2. **Later, if find-the-bug becomes a regular exercise type:** a site-builder card for `kind=bug`, with three steps in order (find, then explain in free text with a self-mark, then fix) and the explanation saved to progress. The spec is in [educator.md § kind=bug](educator.md#kindbug-description-for-the-site-side-dont-build-here). The educator estimates one site-builder session. That is a judgment, not a measurement.
3. **Optional:** the tutor grades the saved explanations during `/study`. Decide this after using step 2; it costs tokens on every study session.

## Still open, each needs its own card

- **Smoke can't run on this server:** `smoke.mjs` wants Google Chrome, which isn't installed. The educator ran smoke against the Playwright Chromium instead ([Gaps 5](educator.md#gaps-ranked)). This is a site or devops card.
- Card for step 1 above (content), and possibly for step 2 (site-builder).
- Does `progress.js` export allow a per-block payload (needed for `kind=bug`)? Not checked.
