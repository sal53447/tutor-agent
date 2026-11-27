summary: The baseline cost of one add-lesson run (card #10, d1c, 2026-11-27) is about 0.5M weighted tokens and 7½ min; about half is the orchestrator's re-read context.

- **Agents (weighted: in 1, cache write 1.25, cache read 0.1, out 5):**
  - author 150k (2:02)
  - reviewer 70k (0:40)
  - fix loop 33k (0:29)
  - re-review 30k (0:25)
- **Orchestrator:** 25 turns, 286k weighted, about 180k without measuring turns. It starts with 55k context; subagents start with about 15k.
- **Gates for one lesson:** build 0.1 s, validate 0.2 s, snippets 1.2 s, smoke 6.2 s.
- **Full `npm run check` at 3 lessons:** 19.6 s, growing about 5 s per lesson.
- **How tokens were measured:** sum `message.usage` per unique message id from `~/.claude/projects/<proj>/<session>/subagents/agent-<id>.jsonl`, split by timestamp. Scripts are in the card #10 report.
