summary: Philosophy fits this platform if most practice is made mechanically gradable (find-the-line, build-the-argument-map, mcq) and writing is kept for a few goals. Six of today's blocks work as-is (concept, bridge, diagram, timeline stepper, mcq, recall), five new ones are needed, written answers are self-marked for free and optionally tutor-graded in /study (~32k tokens per answer, consistent in a small test). The real costs are correctness checking (nothing "runs" in philosophy) and DSA-only rules in the format and the tutor.

# Educator: blocks for text-based subjects (#8)

Research only. Nothing was built. The pilot lesson and grading test are in my lab (`~/lab/tutor-agent/8/`).

## The question

How could philosophy (and other text subjects) work on a platform built for code? What does learning it well look like, which blocks already fit, what's missing, how are written answers checked without a human, at what cost, and what carries over to history or economics?

## Short answer

- **Yes, it can work.** In DSA a test checks the learner's code. In philosophy the equivalent is: *did you find the right sentence, build the right argument map, pick the reason that actually works.* All three can be graded by the page itself, with zero tokens.
- **Writing can't be graded by the page.** Use a rubric the learner ticks themselves after seeing a strong and a weak model answer (free), plus optional tutor feedback in `/study` (costs tokens).
- **Biggest cost isn't tokens.** It's that nothing in a philosophy lesson can be *run*. In DSA the gates prove the lesson is right. Here a wrong quote or a misattributed argument passes every gate, and Pouyan can't spot it himself. The review step has to check quotes and claims against sources.

## 1. What learning philosophy looks like when done well

Philosophy courses teach a small set of skills over and over, on different texts. After a lesson, the learner should be able to:

| skill | what the learner does | engineer's bridge |
|---|---|---|
| **Read closely** | Find the sentence where the author makes the claim, and notice the conditions on it | Reading a spec and finding the clause that matters |
| **Reconstruct** | Turn prose into numbered premises → conclusion; spot a hidden premise | Turning a design doc into its assumptions |
| **Evaluate** | Say whether the conclusion follows (*valid*) and whether the premises are true (*sound*) | A correct proof from a wrong axiom |
| **Object and reply** | Give the strongest objection, then the best answer to it | Threat modelling; steelmanning in code review |
| **Write** | 150–300 words: take a position, give a reason, meet a counter | An ADR: decision, reasons, rejected alternatives |
| **Discuss** | Defend a view live against pushback | A design review |

What "done well" means, from the teaching side (standard practice, my judgment of what matters most):
- **Primary text first, but in short excerpts** (5–15 lines), with the teacher's notes beside them. Not textbook summaries alone.
- **One argument per lesson**, reconstructed explicitly. Beginners fail mostly by summarising instead of reconstructing.
- **Objections are content, not an afterthought.** Every argument comes with its best objection and a reply.
- **Writing is where the learning happens**, and it needs feedback. That is the hard part to automate.
- **Factual recall is small but real**: who argued what, where, against whom. Recall cards fit this well.

## 2. Today's blocks: what works, what's missing

### Works today, unchanged

| block | use in philosophy | in the pilot |
|---|---|---|
| `concept` | Explain the setup, the objection | #01, #09 |
| `bridge tag="…"` | Bridges from engineering (the tag already overrides "Python bridge") | #03 |
| `diagram` | A **static argument map**: premise boxes, conclusion pill, objection note, edges labelled "supports" / "attacks" | #06 |
| `stepper kind=timeline` | Replay a sequence: rounds of doubt, a debate turn by turn | #02 |
| `exercise kind=mcq` | "Why does X fail?" with distractors that are real misreadings. The workhorse | #07 |
| `recall` | Who argued what, where; the shape of each argument | #12 |

`playground`, `predict`, `fix`, `complete` don't apply (they run JavaScript).

### Missing, ranked

| new block | what it does | graded by | rank | site cost (judgment) |
|---|---|---|---|---|
| **`source`** | A primary-text excerpt with line numbers, a citation, and author notes (glosses) in the margin | — | **blocking**: no subject of this type works without it | small: ~1 site-builder session |
| **`exercise kind=locate`** | "Click the line(s) where…". Points at a `source` block | the page, 0 tokens | **important**: tests close reading mechanically | small, same session as `source` |
| **`exercise kind=written`** | Textarea with a word range → reveal model answers (strong and weak) → learner ticks the rubric points they met. Text saved to progress | the learner (self-mark); optionally the tutor | **blocking** for the "write" goal | ~1 session. It's stage 2 of the `kind=bug` spec from #9, generalised |
| **`exercise kind=argmap`** | Drag given statements into slots (claim, premise, objection, reply); some cards are distractors | the page, 0 tokens | **important**: tests reconstruction, the core skill | the largest: ~1–2 sessions (drag-and-drop, phone layout). Frontend's call |
| **`discuss`** | A button that copies a ready `/study` prompt ("play Lichtenberg and push back on my answer to ph1a-10") | the tutor | nice-to-have | tiny: no logic on the page |

Shared prerequisite (already open from #9): **progress must hold a per-block payload** (the written text, the self-marked points). Today a block stores only `passed / attempts / lastSeen`. Without this, the tutor can't see what the learner wrote.

Not recommended: a live chat widget on the page. It would need an API key in the browser and money per message. Dialogue belongs in `/study`, which already exists.

## 3. Checking written answers without a human

Three options, combinable. Recommended: **A always, B on demand, C as part of A.**

**A. Self-mark against a rubric (0 tokens).** After writing, the learner sees a strong and a weak model answer, then ticks which rubric points their own answer meets. It works because the rubric points are *checkable features*, not grades ("names which premise the objection attacks", "doesn't use God before Meditation III"). Weakness: learners over-mark themselves. Mitigation: the weak model answer comes with an explanation of exactly which points it misses, which trains the eye.

**B. Tutor feedback in `/study` (costs tokens).** The tutor reads the saved answer from `progress.json`, grades each rubric point, and gives one improvement. I tested this (lab `grading/`): 4 answers of different quality (strong, weak, middling, fluent-but-flawed), each graded twice by Sonnet with the pilot's rubric.

| answer | my key | run 1 | run 2 |
|---|---|---|---|
| A strong | 5/5 | 5/5 | 5/5 |
| B weak | 1/5 | 1/5 (same points) | 1/5 (same points) |
| C middling | 3/5, point 2 unclear | 3/5, point 2 = no | 3/5, point 2 = no |
| D fluent but flawed | 3/5 | 3/5 (same points) | 3/5 (same points) |

- Same point-by-point verdict in both runs for all 4 answers, and the same as my key. The feedback was specific and right (caught D attacking the inference instead of the "I", caught C being under the word count, caught B using God too early).
- One small slip: A got point 2 marked "met" while the feedback said the premise wasn't named.
- **What this does not show:** I wrote the answers and the key, and 4 answers is a tiny sample. It shows consistency on a concrete rubric, not that the grader agrees with a philosopher. Published studies are mixed: good agreement with well-written rubrics, weak agreement where rubric points are vague or need expert knowledge ([medical short answers, 2025](https://arxiv.org/html/2505.04645v1); [rubric-conditioned grading, 2026](https://arxiv.org/html/2601.08843v1); [benchmark review incl. drift over time, 2026](https://arxiv.org/html/2603.10233)). The design rule follows: **rubric points must be concrete and checkable.** "Shows understanding" is not a rubric point.
- **Token cost (measured):** ~32k input tokens per graded answer, of which ~31k is Claude Code's own context and only ~1k is the answer and rubric. Output 100–500 tokens. As a bare `claude -p` call that's $0.08 with an empty cache and under $0.01 when the cache is warm. Through the `tutor` agent in `/study`, add ~6k for reading the lesson source. A 3-round "push back on me" dialogue: roughly 100–150k input tokens, mostly cached. On Pouyan's subscription this counts against usage limits, not money. Estimate: grading every written answer in a 10-lesson module (≈2 each) costs about as much as one content-author run.

**C. Model answers (no grader).** A strong and a weak answer, with the weak one annotated against the rubric. Cheap to write, and it's the part of A that does most of the teaching. The author writes these anyway.

**What it means for Pouyan to maintain:** each `written` exercise adds a rubric (5 lines) and two model answers to the lesson, so the author's work per lesson goes up by roughly a third (judgment). Nothing runs on a server, and the site stays static. The grader prompt lives in the tutor agent, one place. The risk he can't easily check himself: whether the model answers are *philosophically* right. That's the reviewer's job (see risks).

## 4. Pilot lesson

`~/lab/tutor-agent/8/pilot/ph1a-cogito.md`: Descartes' cogito, in today's format plus the new blocks. Every block carries a `[TODAY]` or `[NEW]` comment. Goals:
1. Reconstruct the cogito as premises → conclusion and say why it survives the evil demon.
2. Find, in Descartes' text, the sentence stating the cogito and its condition.
3. Explain why "I walk, therefore I am" fails (Gassendi's objection and Descartes' reply).
4. Write a 120–200 word assessment of Lichtenberg's objection.

| # | block | status | tests goal |
|---|---|---|---|
| 01 | concept: the method of doubt | TODAY | — |
| 02 | stepper timeline: beliefs knocked out round by round | TODAY | 1 |
| 03 | bridge "Engineer's bridge": doubt as a threat model, cogito as root of trust | TODAY | — |
| 04 | **source**: Meditation II excerpt (Veitch, public domain), 11 lines + 3 glosses | NEW | — |
| 05 | **exercise locate**: click the conclusion *with its condition* (lines 10–11) | NEW | 2 |
| 06 | diagram: the cogito as an argument map + Lichtenberg attacking P1 | TODAY | 1 |
| 07 | exercise mcq: why can't the demon touch "I exist"? (distractors: God, the body) | TODAY | 1 |
| 08 | **exercise argmap**: build Gassendi's objection and the reply; 2 distractor cards | NEW | 3 |
| 09 | concept: Lichtenberg's objection and two replies | TODAY | — |
| 10 | **exercise written**: rubric (5 points), strong and weak model answer | NEW | 4 |
| 11 | **discuss**: "play Lichtenberg and push back for three rounds" | NEW | 4 |
| 12 | recall: 6 cards | TODAY | all |

Goal coverage: every goal has a graded exercise, 3 of 4 graded by the page, 0 tokens. The rubric and model answers in #10 are the ones the grading test used.

How the new blocks read in source (the full file is in the lab):

````markdown
::: exercise #05 kind=locate of=#04
Click the line(s) where Descartes states the conclusion together with the condition under which it holds.
```answer
10-11
```
:::

::: exercise #10 kind=written words=120-200
Does Lichtenberg's objection defeat the cogito? Take a side, give your strongest reason, and answer one counter to it.
```rubric
- States a clear position in the first two sentences
- Says which part of the argument the objection targets (the "I" in P1, not the inference)
…
```
```model strong
…
```
```model weak
…
```
:::
````

The pilot was not built or run through the gates (no renderer exists for the new blocks). The facts in it are standard (Meditation II, Gassendi's Fifth Objections, Lichtenberg's "it thinks"). The Veitch wording is listed under `gaps` and should be checked against a scan before use.

## 5. What carries over to other text subjects

| | philosophy | history | economics |
|---|---|---|---|
| `source` + `locate` | primary texts | **the core**: documents, "which line shows the author's bias?" | less: data and models matter more |
| `argmap` | arguments | causal claims ("why did X happen": causes, evidence, counter-evidence) | policy arguments |
| `written` + rubric | essays | source analysis, short essays | explain a mechanism in words |
| `stepper timeline` | debates | **chronology**, already works | — |
| `diagram` | argument maps | causal maps | supply/demand, flows (static) |
| new need | — | maps (a picture is fine at first) | **charts you can move** (shift a curve, see the price change). A different block, close to a `playground` with a graph. Supply-chain economics is closer to Pouyan's domain, so this may be the subject he'd want first |
| runnable code | no | no | **yes**: small models in JS (elasticity, a queue, inventory). Today's playground already works |

So: `source`, `locate`, `written`, `discuss` and the self-mark rubric carry over to every text subject. `argmap` carries over to anything that argues. Economics is the odd one out: it's half text, half numbers, and the numbers half fits today's platform better than philosophy does.

## Separate finding: the format and agents are written for DSA

Not a blocker for research, but it will be the first thing a philosophy card hits:
- The spec and validator assume code: "a Python bridge where the idiom differs" (a validator warning), "every goal has an exercise where the learner writes code", voice "code-forward". These need to become **per-course rules** (a course says which checks apply).
- The `tutor` agent and the `study` skill are hard-wired to DSA, JavaScript and Python. A second course needs either a course-neutral tutor or one tutor per course.
- `content-reviewer` proves correctness by running code. For text subjects it needs a different job: **check every quote against its cited source and every attribution** ("Gassendi said X" — where?). Without that, there is no correctness gate at all.

## Recommendation

1. **Don't build anything now.** DSA is the active course (#1). This answers "could it work": yes.
2. **If Pouyan wants to try it:** one card for site-builder + frontend: `source` + `locate` + `written` (self-mark only) + per-block payload in progress. About 3 sessions (judgment). Then pilot `ph1a` and use it for a week before building `argmap` or tutor grading.
3. **Tutor grading** only after he has used the self-mark for a while and wants more. It's cheap per answer, the cost is in the habit.
4. **Consider economics before philosophy** if the goal is "a second subject that's useful at work". That's a question for Pouyan, not me.

## Open risks

- **Correctness can't be tested.** The biggest risk. A fluent, wrong lesson passes every gate. Mitigation: a quote-and-attribution check in review, sources with line refs, `gaps` used honestly.
- **Grading reliability** was shown only on my own answers and key. Before trusting it, have Pouyan write 3–4 real answers and compare the grade with his own reading.
- **Self-marking inflation**: learners tick too generously. Annotated weak answers help; I can't measure how much.
- **Translations and copyright**: use public-domain translations (Veitch, Haldane & Ross) or short quotes. Modern translations (Cottingham) are copyrighted.
- **Pouyan isn't a philosopher.** Fine as a learner, but he can't judge the content. Pick well-documented, standard topics (the Stanford Encyclopedia of Philosophy as the main source).

Lab files: `pilot/ph1a-cogito.md` (the lesson), `grading/` (grader prompt, 4 answers, 8 JSON results with token counts).
