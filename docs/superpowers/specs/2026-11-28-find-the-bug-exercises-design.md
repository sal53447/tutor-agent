summary: Card #9 design: add two "AI code review" find-the-bug exercises (#18–#21) to d1b by inserting the educator's proven appendix text as written, gate them with content-reviewer, and document the pattern and the "looks AI-written" rules in content-format; no site change.

# Find-the-bug exercises (AI-era assessment) (card #9)

Status: for Pouyan's review · 2026-11-28 · branch `find-the-bug-exercises-ai-era-as`
Inputs: [brief](../../briefs/2026-11-27-find-the-bug-exercises-ai-era-assessment/brief.md) · [educator.md](../../briefs/2026-11-27-find-the-bug-exercises-ai-era-assessment/educator.md) (its Appendix is the source text)

## Intent

The learner increasingly reviews code an assistant wrote rather than writing it. That code compiles, reads well, carries a confident comment, and passes its own checks. Its bug sits in an assumption, not in the syntax. These exercises train the reviewer's skill. The learner **finds** the bug (writes an input that breaks the code), **fixes** it, and says **why** it broke (an mcq). Each exercise hides a bug d1b already teaches (#07, #11, #14), so it tests whether the learner can apply what they learned, not trivia.

## Goals

- d1b gets two find-the-bug pairs from the educator appendix:
  - #18 `kind=fix` + #19 `kind=mcq`: `firstIndexOf`, an exact-match search that claims to return the "first occurrence"
  - #20 `kind=fix` + #21 `kind=mcq`: `isqrt` with a `(lo + hi) >> 1` midpoint
- `content-format` documents the pattern, so future authors can write one without the brief.

## Non-goals

- No `kind=bug` widget, no free-text "why", no enforced find → explain → fix order. That is a later site-builder card if this exercise type becomes regular (brief step 2).
- No tutor grading of explanations (brief step 3).
- No change to `build.mjs`, the runtime, the validator, snippets or smoke.
- No change to `scripts/smoke.mjs`. The lab clone's diff patched it for Chrome, and that patch isn't needed: on this branch smoke already takes `$CHROME`, and Playwright's Chromium is cached. The brief's "smoke can't run here" item is already solved, so it needs no card.

## Anti-goals

- Rewording the pilots so far that they no longer match what was proven (snippets 12/0, plus the educator's adversarial fixes).
- Code that looks planted: syntax tells, odd names, dead code, more than one defect.
- Fix-test messages that give the counterexample away.

## Approaches

| | approach | trade-off |
|---|---|---|
| **A (picked)** | Insert the appendix text as written, run the checks, then `content-reviewer`. `content-author` is called only if the reviewer has BLOCKING findings. | Cheap and keeps the proven text. Follows CLAUDE.md "scripts, not agents, for anything mechanical". The text isn't adapted to the lesson by an author pass. |
| B | Full pipeline: `content-author` merges and may rework the text, then `content-reviewer`. | Matches the card's first wording. Costs an extra agent run, and the proven text may drift. |

Pouyan picked **A** (2026-11-28).

## Design

### 1. d1b source (`src/dsa/foundations/d1b-binary-search.md`)

- Insert #18 and #19 directly after the `::: exercise #10` block, and #20 and #21 directly after `::: exercise #12`. That puts each pair next to the exercise it builds on. Block ids are new and existing ids are unchanged. Blocks appear in source order, not id order (#17 already sits before #10).
- The text is the educator appendix, character for character. Copy it from `educator.md`, not from the lab clone's diff.
- The frontmatter is unchanged. Goal 3 ("recognise and fix the classic bugs") and goal 4 (`isqrt`) already cover both pairs. `gaps` stays `[]`.

### 2. Manifest (`assets/manifest.js`)

- *My call:* d1b `minutes` goes from 25 to 40. Each fix + mcq pair is about 7–8 minutes.

### 3. content-format (`.claude/skills/content-format/SKILL.md`)

A new subsection under `### exercise`, "Find-the-bug (AI code review)", containing:
- **The shape:** one `kind=fix` block with `tag="AI code review"`, followed by one `kind=mcq` for the why.
- **The starter:** the AI's code with a doc comment that states the false assumption, plus its own passing `console.log` checks, then `const counterexample = …;` with a value that doesn't break the code.
- **Test 1 (find):** a private copy of the original (`__ai`) and an oracle. The test passes only if the learner's counterexample makes them disagree. It checks the input domain first.
- **Hangs:** made finite inside the tests with a step cap in `__ai` or a `valueOf` read counter that throws.
- **Tests 2 and up (fix):** spec tests with neutral messages ("wrong on a hidden input").
- **The solution** contains a working counterexample, so the gate proves that test 1 can pass.
- **The mcq's** wrong options are other real bugs from the lesson.
- **The "looks AI-written" rules** from educator.md:
  - a confident comment that states the false assumption
  - the AI's own checks pass
  - the bug survives small inputs and one "big" input (probe this before writing the prompt)
  - exactly one defect, and one the lesson teaches
  - no syntax tells
  - the prompt states the domain and every bound the tests enforce
- **The known limits:** the why is recognised, not written; the order isn't enforced; "Show solution" reveals the counterexample.
- One short example: a trimmed #18, pointing to d1b for the full one.

### 4. Gate (definition of done, from CLAUDE.md)

- `CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run check` is clean, including snippets for d1b: the solution passes and the starter fails for #18 and #20.
- `content-reviewer` on d1b has no BLOCKING findings. Content findings go back through `content-author` (one pipeline, under cost discipline).
- `INDEX.md` is refreshed through `curriculum-indexer`, so the d1b summary names the AI-code-review exercises.

## Calls left as they were decided

- #20 accepts `Math.floor(Math.sqrt(n))` as a fix, although #12 forbids `Math.sqrt`. The educator allows this on purpose, because a code reviewer would accept it. *My call:* keep it. If `content-reviewer` raises it, it's NON-BLOCKING unless the reviewer argues otherwise.

## Left to the builder

- The exact wording and position of the new content-format subsection, and how much the example is trimmed.
- How the reviewer's non-blocking findings are handled: fix the cheap ones, list the rest in the card report.
