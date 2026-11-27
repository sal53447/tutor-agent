summary: Philosophy can work here: most practice can be graded by the page (find the line, build the argument map, multiple choice), writing is self-marked against a rubric, and the tutor can optionally grade it in /study (~32k tokens per answer, consistent in a small test). Five new blocks would be needed. The real gap is checking correctness, since nothing in a text lesson runs. Recommendation: build nothing now.

# Blocks for text-based subjects (philosophy) (#8)

Research only, as Pouyan reframed it on 2026-11-27. DSA stays the only course being built (#1).

Advisor files: [educator.md](educator.md). Lab report: [8-text-subjects](../../agents/educator/reports/8-text-subjects.md).
Frontend was not launched: with nothing to build, the site-cost numbers below are the educator's estimates, not frontend's.

## The answer

**Yes, it can work, and most of it needs no AI grading.** In DSA a test checks the learner's code. In philosophy the page can check three things just as mechanically ([educator §1–2](educator.md#1-what-learning-philosophy-looks-like-when-done-well)):

- **Find the line**: "click the sentence where Descartes states the conclusion and its condition".
- **Build the argument map**: drag given statements into premise / conclusion / objection / reply slots, with decoy cards.
- **Pick the reason**: multiple choice where the wrong options are real misreadings.

Only **writing** (the core skill) can't be graded by the page. For that: the learner sees a strong and a weak model answer, then ticks which rubric points their own answer meets (free), and can ask the tutor for feedback in `/study` (costs tokens) ([educator §3](educator.md#3-checking-written-answers-without-a-human)).

## What a lesson looks like

The educator wrote a pilot: Descartes' cogito, 12 blocks, 4 goals, every goal with a graded exercise, 3 of 4 graded by the page ([educator §4](educator.md#4-pilot-lesson); full source in the [lab report](../../agents/educator/reports/8-text-subjects.md)). It was not built or run through the checks: the new blocks have no renderer yet.

## What the site would need

**Works today, unchanged** (6 blocks): concept, bridge (with a custom label), diagram (a static argument map), timeline stepper, multiple choice, recall cards. I checked these against the format spec.

**New, ranked** ([educator §2](educator.md#missing-ranked)):

| new block | what it does | graded by | need | site cost (educator's estimate) |
|---|---|---|---|---|
| `source` | primary-text excerpt with line numbers, citation, margin notes | — | blocking | ~1 session |
| `locate` exercise | click the right line(s) in a `source` | the page | important | same session |
| `written` exercise | textarea → model answers → self-mark the rubric; text saved | learner; tutor optional | blocking | ~1 session (generalises the `kind=bug` stage 2 from #9) |
| `argmap` exercise | drag statements into argument slots | the page | important | 1–2 sessions, the largest; drag-and-drop on a phone is frontend's call |
| `discuss` | button that copies a ready `/study` prompt | the tutor | nice-to-have | tiny |

Shared prerequisite, already open from #9: progress must store a payload per block (the written text, the ticked points). Today it only stores passed / attempts / last seen.

No live chat on the page: it would need an API key in the browser. Dialogue belongs in `/study`.

## How reliable is tutor grading of free text

Measured ([educator §3](educator.md#3-checking-written-answers-without-a-human), [note](../../agents/educator/notes/llm-rubric-grading-measured.md)): Sonnet graded 4 answers (strong, weak, middling, fluent-but-flawed) twice each against a 5-point rubric. **Same point-by-point verdict in both runs for all 4, and the same as the educator's key.** One slip: a point marked "met" while the feedback said it wasn't.

Cost: ~32k input tokens per answer, of which ~31k is Claude Code's own context. I re-read the 8 result files: $0.08 with a cold cache, $0.005 warm. On the subscription it counts against usage limits, not money. Grading every written answer in a 10-lesson module costs about one content-author run.

What it does **not** show: the same agent wrote the answers and the key, and n=4. It shows consistency, not agreement with a philosopher. Published studies agree: works with concrete rubric points ("names which premise the objection attacks"), weak with vague ones ("shows understanding").

## Trade-offs and risks

- **No correctness gate.** The biggest risk. In DSA the checks prove the lesson right; a fluent but wrong philosophy lesson passes every check, and Pouyan can't spot it himself. The reviewer would need a new job: check every quote and attribution against its cited source ([educator, open risks](educator.md#open-risks)).
- **The format and agents are DSA-specific.** The spec and validator expect code exercises and Python bridges; the tutor and `/study` are hard-wired to DSA and JavaScript. A second course needs per-course rules and a course-neutral tutor (or one per course) ([educator, separate finding](educator.md#separate-finding-the-format-and-agents-are-written-for-dsa)). That is the first thing any second subject hits, not just philosophy.
- **More author work:** each written exercise adds a rubric and two model answers, roughly a third more per lesson (judgment).
- **Self-marking inflation:** learners tick generously; the annotated weak answer helps, unmeasured.
- **Copyright:** public-domain translations only (Veitch, Haldane & Ross), or short quotes.

## Other text subjects

`source`, `locate`, `written`, `discuss` and self-marking carry over to any text subject; `argmap` to anything that argues. History fits best (documents and chronology). **Economics is half numbers**: its numeric side fits today's playground better than philosophy does, but it would also want an interactive chart block (shift a curve, watch the price). Supply-chain economics is close to Pouyan's work ([educator §5](educator.md#5-what-carries-over-to-other-text-subjects)).

## Recommendation

1. **Build nothing now.** DSA (#1) is the active course; this card answers "could it work": yes.
2. **If Pouyan wants to try it**, one card for site-builder + frontend: `source` + `locate` + `written` (self-mark only) + the per-block progress payload, about 3 sessions. Pilot the cogito lesson and use it for a week before building `argmap` or tutor grading.
3. **Before trusting tutor grading**, Pouyan writes 3–4 real answers and compares the tutor's grade with his own reading.

## Open for Pouyan

- **Which second subject, if any: philosophy or economics?** If the goal is a second subject that helps at work, the educator suggests economics first. This needs a different short research card (interactive charts), not this one.
- Whether a second course is wanted at all before DSA is done. Either way, the per-course rules and course-neutral tutor come first.
