summary: #8 asked how philosophy/text subjects could work here. Answer: 6 blocks work as-is; add source, locate, written (self-mark), argmap, discuss; Sonnet rubric grading was consistent (8/8 runs matched key) at ~32k input tokens per answer; the real gap is a correctness gate for text.

# #8 text subjects

## Asked
Research only: what learning philosophy well looks like, which blocks fit, what's missing, how to check written answers without a human (cost in tokens), one pilot lesson, carry-over to history/economics.

## Tried
1. Read the card, content-format spec, validator rules (`scripts/validate.mjs` 226-230), tutor agent, study skill, progress shape, and my #9 report (its `kind=bug` stage 2 is the seed of `kind=written`).
2. Wrote the pilot `ph1a-cogito.md` with `[TODAY]`/`[NEW]` markers per block.
3. Grading test: 4 answers (strong, weak, middling, fluent-but-flawed) × 2 runs, `claude -p --model sonnet`, the pilot's 5-point rubric, JSON verdict per point. Read token usage from the JSON.
4. Two web searches: LLM short-answer grading reliability; Veitch wording of Meditation II.

## Found
- Works today: concept, bridge (`tag=`), diagram (static argument map), stepper timeline (rounds of doubt, debates), mcq, recall.
- Missing: `source` (blocking), `exercise kind=written` with rubric + strong/weak model answers + self-mark (blocking), `kind=locate` (important), `kind=argmap` drag-into-slots (important, largest UI cost), `discuss` button to /study (nice). Shared prerequisite with #9: per-block payload in progress.
- Grading: identical point-by-point verdicts on both runs for all 4 answers, all matching my key (A 5, B 1, C 3, D 3). One slip: A point 2 marked met while feedback said not named. Feedback was specific and correct.
- Tokens: ~32.5k input per call (≈31k Claude Code context, ≈1k answer+rubric), 108-489 output; $0.08 cold cache, $0.0046 warm. Via tutor agent add ~6k for the lesson source.
- Literature: mixed; weak agreement when rubric points are vague or expert-dependent → rubric points must be concrete features.
- Format finding: spec/validator/tutor/reviewer are DSA-specific (Python bridge warning, "writes code" rule, tutor hard-wired). Text subjects have no correctness gate: reviewer must check quotes and attributions against sources.
- Carry-over: source/locate/written/discuss to every text subject; history fits best; economics is half code and fits today's playground, and is closer to Pouyan's work.

## Didn't work
- Nothing failed. Not done: rendering the pilot (no renderer for new blocks); grading against a human expert's key.

## Snippets
Run (from `grading/`):
```bash
for a in A B C D; do for r in 1 2; do echo "$a $r"; done; done | xargs -P 8 -n 2 sh -c 'cat grader.md ans_$0.txt | claude -p --model sonnet --output-format json > out_$0_$1.json 2>err_$0_$1.txt'
```
```python
import json,glob
for f in sorted(glob.glob('out_*.json')):
    d=json.load(open(f)); u=d.get('usage',{})
    print(f, d.get('result','')[:300].replace('\n',' '))
    print('   in',u.get('input_tokens'),'cache_create',u.get('cache_creation_input_tokens'),'cache_read',u.get('cache_read_input_tokens'),'out',u.get('output_tokens'),'cost',d.get('total_cost_usd'))
```
grader.md:
```text
You are grading a learner's written answer in a philosophy lesson. Be strict and fair. Grade only against the rubric.

Question: Does Lichtenberg's objection defeat the cogito? Take a side, give your strongest reason, and answer one counter to it. (120-200 words)

Context the learner had: the cogito mapped as P1 "I am doubting/being deceived", P2 "doubting is thinking", P3 "whatever thinks exists", C "I exist". Lichtenberg: Descartes is entitled only to "it thinks"; the single self is assumed. At this point in the Meditations, God, the body and the external world are NOT yet available.

Rubric (each point met / not met):
1. States a clear position (defeats / doesn't / partly) in the first two sentences
2. Says exactly which part of the argument the objection targets (the "I" in P1, not the inference)
3. Gives a reason for the position that isn't just a restatement
4. Raises a counter to the position and answers it
5. Doesn't use anything Descartes hasn't earned yet (God, the body, the external world)

Reply as JSON only: {"points":[1|0,1|0,1|0,1|0,1|0],"score":N,"feedback":"<=60 words, the single most useful improvement"}

Answer:
```

answers.txt (split into ans_A..D.txt; header lines carry the expected score):
```text
=== A (strong, expected 5/5)
Partly. Lichtenberg is right that "I think" assumes more than the demon-proof experience gives: what is certain is that thinking is occurring, not that one enduring self does it. But that doesn't defeat the cogito's job. Descartes needs one belief the demon can't falsify, and "a thinker exists now" is still that belief: a thought with no one having it is hard to even make sense of. The counter is that this "thinker" is so thin it can't support the later Meditations, which need a lasting mind. I accept that cost: the cogito survives as a foundation, but a narrower one than Descartes advertises.
=== B (weak, expected 1/5: only point 1)
The objection fails because Descartes clearly says "I think therefore I am" and it is obviously true that when I think, I exist. Lichtenberg is just playing with words. Also Descartes later proves God exists so the self is guaranteed.
=== C (middling, expected 3/5: 1,3,5 yes; 2 vague; no counter answered)
I don't think Lichtenberg defeats Descartes. Even if we only say "it thinks", thinking has to be happening somewhere, and Descartes only needed something certain to start from. A thought is always someone's thought, the same way pain is always felt by someone. So the cogito still gives Descartes a starting point that the evil demon cannot remove, even if it's not the full self he wanted.
=== D (fluent but flawed, expected 2/5: 1 and 4 yes; misplaces target on the inference; uses the body)
Yes, Lichtenberg defeats the cogito. The problem is the "therefore": moving from thinking to existing is an invalid inference, because the premise "whatever thinks exists" is never proved. Someone might reply that the inference is obvious, but obviousness is not proof, and Descartes himself demands proof for everything. Moreover, since I can feel my body while I think, the thinking might just be a bodily process, so there is no separate "I" at all.
```

Pilot lesson, full (`pilot/ph1a-cogito.md`):
`````markdown
---
id: ph1a
title: "The cogito: the one thing you can't doubt"
goals:
  - Reconstruct the cogito as numbered premises and a conclusion, and say why it survives the evil-demon doubt
  - Find, in Descartes' own text, the sentence that states the cogito and the condition attached to it
  - Explain why "I walk, therefore I am" fails where "I think, therefore I am" holds (Gassendi's objection and Descartes' reply)
  - Write a 120-200 word assessment of Lichtenberg's objection ("it thinks", not "I think")
sources:
  - "Descartes, Meditations on First Philosophy (1641), Meditation II, tr. John Veitch (public domain)"
  - "Descartes, Fifth Replies (to Gassendi), and Principles of Philosophy I.9"
  - https://plato.stanford.edu/entries/descartes-epistemology/
gaps:
  - Check the Veitch wording of the excerpt against a scanned edition before publishing
---

<!-- STATUS KEY for this pilot:
     [TODAY]  = block type that exists and renders now
     [NEW]    = block type or exercise kind that does not exist; spec in educator.md
-->

<!-- [TODAY] concept -->
::: concept #01
## The project: find one belief that can't be wrong
Descartes wants a foundation for knowledge. His method: throw out every belief that could *possibly* be false, then see what's left.
Three rounds of doubt, each stronger than the last:
1. **Senses** sometimes deceive (a straight stick looks bent in water).
2. **Dreams**: you can't be sure you're not dreaming right now.
3. **The evil demon**: imagine a powerful deceiver who makes even 2 + 3 = 5 feel certain when it's false.

The question for this lesson: does *anything* survive round 3?
:::

<!-- [TODAY] stepper kind=timeline: the rounds of doubt, replayed. Works as-is. -->
::: stepper #02 kind=timeline
```json
{ "steps": [
  { "label": "Start", "note": "All beliefs are still standing.",
    "state": { "lanes": [ { "name": "beliefs", "items": [ {"label":"the world","state":"idle"}, {"label":"my body","state":"idle"}, {"label":"2+3=5","state":"idle"}, {"label":"I exist","state":"idle"} ] } ] } },
  { "label": "Senses doubted", "note": "Senses sometimes deceive, so beliefs based <em>only</em> on them are out.",
    "state": { "lanes": [ { "name": "beliefs", "items": [ {"label":"the world","state":"active"}, {"label":"my body","state":"idle"}, {"label":"2+3=5","state":"idle"}, {"label":"I exist","state":"idle"} ] } ] } },
  { "label": "Dream doubt", "note": "I could be dreaming that I have a body.",
    "state": { "lanes": [ { "name": "beliefs", "items": [ {"label":"the world","state":"done"}, {"label":"my body","state":"active"}, {"label":"2+3=5","state":"idle"}, {"label":"I exist","state":"idle"} ] } ] } },
  { "label": "Evil demon", "note": "Even arithmetic could be a planted error.",
    "state": { "lanes": [ { "name": "beliefs", "items": [ {"label":"the world","state":"done"}, {"label":"my body","state":"done"}, {"label":"2+3=5","state":"active"}, {"label":"I exist","state":"idle"} ] } ] } },
  { "label": "Test 'I exist'", "note": "To be deceived, there must be someone <em>being</em> deceived. Doubting it confirms it.",
    "state": { "lanes": [ { "name": "beliefs", "items": [ {"label":"the world","state":"done"}, {"label":"my body","state":"done"}, {"label":"2+3=5","state":"done"}, {"label":"I exist","state":"active"} ] } ] } }
] }
```
:::

<!-- [TODAY] bridge with tag=: the engineer's way in -->
::: bridge #03 tag="Engineer's bridge"
Think of the method of doubt as a **threat model taken to the limit**: assume an attacker controls every input channel (senses, memory, even your reasoning). The cogito is the one assertion that holds *under total compromise*, because the attack itself needs a target. It's a root of trust, not a proof from axioms.
:::

<!-- [NEW] source: a primary-text excerpt with numbered lines and author glosses.
     Glosses render as margin notes; the learner can add their own highlights (stored in progress). -->
::: source #04 cite="Meditation II, tr. Veitch"
```text
1  But I had the persuasion that there was absolutely nothing in the world,
2  that there was no sky and no earth, neither minds nor bodies;
3  was I not, therefore, at the same time, persuaded that I did not exist?
4  Far from it; I assuredly existed, since I was persuaded.
5  But there is I know not what being, who is possessed at once of the highest power
6  and the deepest cunning, who is constantly employing all his ingenuity in deceiving me.
7  Doubtless, then, I exist, since I am deceived; and, let him deceive me as he may,
8  he can never bring it about that I am nothing, so long as I shall be conscious that I am something.
9  So that it must, in fine, be maintained, all things being maturely and carefully considered,
10 that this proposition (pronunciatum) I am, I exist, is necessarily true each time
11 it is expressed by me, or conceived in my mind.
```
```gloss
4: "since I was persuaded": being persuaded is itself a kind of thinking.
7: The demon's attack needs a victim. That's the whole trick.
10-11: Note the condition: true *each time* it is thought. Not a timeless truth like 2+3=5.
```
:::

<!-- [NEW] exercise kind=locate: click the line(s). Graded mechanically, zero tokens. -->
::: exercise #05 kind=locate of=#04
Click the line(s) where Descartes states the conclusion **together with the condition under which it holds**.
```answer
10-11
```
```explain
Lines 10–11. Line 7 has the conclusion too, but the condition "each time it is expressed or conceived" is what makes it immune to doubt: the act of thinking it is the evidence.
```
:::

<!-- [TODAY] diagram: a static argument map. Works as-is with box/note nodes and labelled edges. -->
::: diagram #06
```json
{ "direction": "down",
  "nodes": [
    { "id": "p1", "label": "P1 I am doubting\n(or being deceived)", "kind": "box" },
    { "id": "p2", "label": "P2 Doubting is\na kind of thinking", "kind": "box" },
    { "id": "p3", "label": "P3 Whatever thinks\nexists", "kind": "box" },
    { "id": "c",  "label": "C I exist", "kind": "pill" },
    { "id": "o",  "label": "Objection (Lichtenberg)\nonly 'thinking occurs'", "kind": "note" }
  ],
  "edges": [ { "from": "p1", "to": "c", "label": "supports" }, { "from": "p2", "to": "c", "label": "supports" },
             { "from": "p3", "to": "c", "label": "supports" }, { "from": "o", "to": "p1", "label": "attacks" } ] }
```
The cogito as a map: three premises jointly support the conclusion; the strongest objection attacks the "I" in P1, not the inference.
:::

<!-- [TODAY] exercise kind=mcq, with diagnostic distractors -->
::: exercise #07 kind=mcq
Why can't the evil demon make "I exist" false, when he can make "2 + 3 = 5" false?
- [ ] Because "I exist" is a simpler proposition than arithmetic
- [x] Because being deceived requires a someone who is deceived, so the attack confirms the belief
- [ ] Because God guarantees that clear ideas are true
- [ ] Because Descartes can feel his body
```explain
The second. God's guarantee comes later (Meditation III) and can't be used yet; the body was already doubted in round 2.
```
:::

<!-- [NEW] exercise kind=argmap: learner drags given statements into premise/conclusion/objection slots.
     Graded mechanically against the author's map, zero tokens. Distractor cards must stay unused. -->
::: exercise #08 kind=argmap
Build Gassendi's objection and Descartes' reply. Drag each statement into the map; two statements belong nowhere.
```json
{ "slots": ["claim", "objection", "reply", "reply-reason"],
  "cards": {
    "a": "I think, therefore I am",
    "b": "Then 'I walk, therefore I am' works just as well",
    "c": "No: I might only be dreaming that I walk",
    "d": "Only the awareness of walking survives the doubt, and awareness is thinking",
    "x1": "Walking is a bodily act, so it proves I have a body",
    "x2": "The demon cannot deceive someone who walks" },
  "answer": { "claim": "a", "objection": "b", "reply": "c", "reply-reason": "d" } }
```
```explain
Descartes' reply: "I walk" can be doubted (dreams), so it can't ground anything. "I am aware that I seem to walk" can't be doubted, but that is a thought, so it's the cogito again.
```
:::

<!-- [TODAY] concept: the objection, presented before the learner writes -->
::: concept #09
## The best objection: who says there's an "I"?
Lichtenberg (18th c.): Descartes was entitled only to "**it thinks**", the way we say "it rains". Thinking is happening; that there is a single, lasting *self* doing it is an extra assumption. If that's right, P1 already smuggles in the conclusion.
Two common replies:
- **Grammar reply**: every thought is *had* from a point of view; a thought nobody has is incoherent.
- **Minimal-self reply**: concede the point; the cogito proves only "a thinker exists now", which is still enough to stop the demon.
:::

<!-- [NEW] exercise kind=written: a free-text answer, self-marked against a rubric after seeing model answers.
     Saved in progress so /study can give tutor feedback. Zero tokens on the page. -->
::: exercise #10 kind=written words=120-200
Does Lichtenberg's objection defeat the cogito? Take a side, give your strongest reason, and answer one counter to it.
```rubric
- States a clear position (defeats / doesn't / partly) in the first two sentences
- Says exactly which part of the argument the objection targets (the "I" in P1, not the inference)
- Gives a reason for the position that isn't just a restatement
- Raises a counter to the position and answers it
- Doesn't use anything Descartes hasn't earned yet (God, the body, the external world)
```
```model strong
Partly. Lichtenberg is right that "I think" assumes more than the demon-proof experience gives: what is certain is that thinking is occurring, not that one enduring self does it. But that doesn't defeat the cogito's job. Descartes needs one belief the demon can't falsify, and "a thinker exists now" is still that belief: a thought with no one having it is hard to even make sense of. The counter is that this "thinker" is so thin it can't support the later Meditations, which need a lasting mind. I accept that cost: the cogito survives as a foundation, but a narrower one than Descartes advertises.
```
```model weak
The objection fails because Descartes clearly says "I think therefore I am" and it is obviously true that when I think, I exist. Lichtenberg is just playing with words. Also Descartes later proves God exists so the self is guaranteed.
```
```explain
The weak answer restates the cogito instead of meeting the objection, calls it "playing with words" without saying why, and uses God, which isn't available yet (rubric points 2, 3 and 5).
```
:::

<!-- [NEW] discuss: no widget logic; renders a "Discuss in /study" button that copies a ready prompt.
     The tutor reads the saved answer from progress.json and gives rubric feedback. Costs tokens; optional. -->
::: discuss #11 of=#10
Ask the tutor to play Lichtenberg and push back on your answer for three rounds.
:::

<!-- [TODAY] recall -->
::: recall #12
### In which work does Descartes argue "I am, I exist" from the evil-demon doubt?
Meditations on First Philosophy (1641), Meditation II. The phrase "cogito, ergo sum" itself appears in the Discourse on Method (French, 1637) and the Principles (Latin, 1644), not in the Meditations.

### Why does the cogito survive the evil-demon doubt?
Being deceived requires someone who is deceived; the attack confirms the belief.

### What condition does Descartes attach to "I am, I exist"?
It is necessarily true each time I think or say it, not as a timeless truth.

### What was Gassendi's objection?
"I walk, therefore I am" should work just as well.

### How does Descartes answer Gassendi?
Walking can be doubted (dreams); only the awareness of seeming to walk is certain, and that is thinking.

### What is Lichtenberg's objection?
Descartes is entitled only to "it thinks"; a single self doing the thinking is assumed, not proved.
:::
`````

## Lab files
- `pilot/ph1a-cogito.md`: the pilot lesson (TODAY/NEW per block).
- `grading/grader.md`, `answers.txt`, `ans_[A-D].txt`: grader prompt and test answers.
- `grading/out_*_*.json`: the 8 Sonnet verdicts with usage and cost.
