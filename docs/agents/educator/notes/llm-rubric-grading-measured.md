summary: Sonnet grading a 120-200 word philosophy answer against a 5-point checkable rubric gave identical point-by-point verdicts on 2 runs × 4 answers and matched the author's key; ~32k input tokens per call (31k is Claude Code context), 100-500 out, $0.08 cold / <$0.01 warm cache.

Measured on card #8 (2026-11-27), `claude -p --model sonnet --output-format json`, lab `~/lab/tutor-agent/8/grading/`.
- Rubric points must be concrete features ("names which premise is attacked"), not "shows understanding"; literature shows weak agreement where points are vague.
- Limits: answers and key written by the same agent; n=4. Consistency, not validity against an expert.
- One slip: a point marked "met" while the feedback said it wasn't fully met.
