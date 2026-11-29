summary: Card #10 measured one add-lesson run (d1c two pointers): about 0.5M weighted tokens and 7½ min. The orchestrator is about half, author 30%, review cycle 25%, gates 8 s and 0 tokens. Smoke needs Chrome, which the dev server lacks.

# #10 lesson cost baseline

## Asked
What does one add-lesson pipeline run cost, in tokens and wall time per step? How long do `npm run check` and each gate take? What are the 2–3 cheapest cuts? Is the produced lesson good enough to keep?

## Tried
1. I made a lab clone (`board lab clone 10`) and ran `npm install` in it (1.6 s).
2. I timed every gate 3 times on the 2 existing lessons. Smoke failed at once: `chromium.launch({channel:"chrome"})` looks for `/opt/google/chrome/chrome`, and Chrome isn't installed. I patched the clone only, adding a `SMOKE_CHROME` env fallback that points at the cached Playwright Chromium.
3. I ran the pipeline as orchestrator, in this order:
   - added d1c to the manifest
   - spawned `content-author` with an 8-line brief
   - timed the checks
   - spawned `content-reviewer`
   - sent the SHOULDs back to the same author (fix loop 1)
   - re-checked, then had the same reviewer re-review
   - refreshed INDEX.md by hand from the frontmatter and `::: ` lines
4. I got tokens from the subagent transcripts (`~/.claude/projects/<proj>/<session>/subagents/agent-<id>.jsonl`), summing `message.usage` once per unique message id. Resumed agents append to the same file, so I split the steps by timestamp. The orchestrator's tokens came from the main session jsonl over the pipeline window.
5. I timed every gate again (3 runs) with d1c added, single-lesson and full.

## Found

### Per step
Weighted: in 1, cache write 1.25, cache read 0.1, out 5.

| Step | Wall | Fresh in | Cache read | Out | Weighted |
|---|---|---|---|---|---|
| author | 2:02 | 43.5k | 179k | 15.6k | 150k |
| checks | 0:08 | 0 | 0 | 0 | 0 |
| reviewer | 0:40 | 34.3k | 80k | 3.8k | 70k |
| fix loop 1 | 0:29 | 4.1k | 135k | 2.8k | 33k |
| re-review | 0:25 | 6.2k | 110k | 2.3k | 30k |
| orchestrator (25 turns, incl. index) | – | 28.8k | 1,963k | 10.7k | 286k (about 180k without measuring turns) |

- **Total:** about 465–570k weighted, 7:28 elapsed (about 5 min without measuring).
- **First-turn context:** the orchestrator starts at 55k (it grows to about 80k); the subagents start at about 15k.
- **Harness counts don't match the transcript sums.** The `<usage><subagent_tokens>` figure is not a sum: 44k for the author against my sum of 238k raw. Use the transcript sums.

### Gates
Median of 3 runs, in seconds.

| Gate | 2 lessons | 3 lessons | d1c only |
|---|---|---|---|
| build | 0.12 | 0.12 | – |
| validate | 0.11 | 0.18 | – |
| snippets | 3.7 | 4.8 | 1.2 |
| smoke | 11.1 | 14.6 | 6.2 |
| check | 15.2 | 19.6 | – |
| vitest | 2.3 | 2.3 | – |

- **Snippets** spawns one Node process per snippet, serially.
- **Smoke** costs about 2 s fixed plus about 4 s per lesson.
- **`npm run check -- <id>`** passes the id only to smoke; snippets still runs every lesson.

### Recommendations (in the brief)
1. Fewer and leaner orchestrator turns: one `lesson` gate script, the author returns the INDEX line, and an authoring session without MCP servers.
2. The author proves its counted caps against brute-force, copy-then-brute-force and correct-but-wasteful variants. This would have avoided the fix loop and the re-review, about 63k.
3. Per-lesson snippets scope and a spawn pool. This saves wall time only.

### The lesson
Keep it.
- **Reviewer:** "ship".
- **Gates:** clean.
- **Fixes in loop 1:** a Proxy penalty on method and symbol access closed the `slice` loophole, and the read cap went from 4000 to 8000.
- **Saved copy:** `reports/10-artifacts/`.

## Didn't work
- **Smoke as committed:** it fails on the dev server because Chrome is missing (see the note `smoke-needs-chrome`).
- **The harness's per-agent token count:** it is not a sum of usage, so it is useless for cost.
- **Sending `npm run check -- d1c` for "one lesson":** it still snippet-checks every lesson.

## Snippets

Gate timing loop (bash/zsh):
```bash
cd ~/lab/tutor-agent/10/clone
export SMOKE_CHROME=$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome
t(){ local s=$(date +%s.%N); "$@" >/dev/null 2>&1; local rc=$?; local e=$(date +%s.%N); printf "%s\t%.2f\trc=%s\n" "$*" $(echo "$e-$s"|bc) $rc; }
H=content/dsa/foundations/d1c-two-pointers.html
for i in 1 2 3; do t node scripts/build.mjs; t node scripts/validate.mjs; t node scripts/run-snippets.mjs $H; t node scripts/run-snippets.mjs; t node scripts/smoke.mjs d1c; t node scripts/smoke.mjs; t npm run check; done
```

Smoke Chrome fallback (the clone's `scripts/smoke.mjs`, line 34):
```js
const browser = await chromium.launch(process.env.SMOKE_CHROME ? { executablePath: process.env.SMOKE_CHROME, headless: !headed } : { channel: "chrome", headless: !headed });
```

`usage.py`, which gives total tokens and tool counts for one transcript (`python3 usage.py <agent.jsonl>`):
```python
import json,sys
f=sys.argv[1]; tot={}; seen=set(); n=0; tools={}; first=last=None
for line in open(f):
    try: d=json.loads(line)
    except: continue
    ts=d.get('timestamp'); 
    if ts: first=first or ts; last=ts
    m=d.get('message') or {}
    if d.get('type')=='assistant' and isinstance(m,dict):
        mid=m.get('id')
        for c in m.get('content') or []:
            if isinstance(c,dict) and c.get('type')=='tool_use':
                k=c['name']; 
                if k=='Bash': k='Bash:'+c['input'].get('command','')[:40].split('\n')[0]
                tools[k]=tools.get(k,0)+1
        if mid in seen: continue
        seen.add(mid); n+=1
        for k,v in (m.get('usage') or {}).items():
            if isinstance(v,int): tot[k]=tot.get(k,0)+v
print('turns',n,'first',first,'last',last)
print(tot)
inp=tot.get('input_tokens',0); cr=tot.get('cache_read_input_tokens',0); cw=tot.get('cache_creation_input_tokens',0); out=tot.get('output_tokens',0)
print('total(all in+out)',inp+cr+cw+out,'fresh in',inp+cw,'cache read',cr,'out',out)
for k,v in sorted(tools.items(),key=lambda x:-x[1])[:25]: print(v,k)
```

`split.py`, which gives tokens per time window (`python3 split.py <jsonl> 2026-11-27T13:53:40 [...]`; the arguments are ISO cut points):
```python
import json,sys
f=sys.argv[1]; cuts=sys.argv[2:]  # boundaries
bounds=['0']+cuts+['9']
for i in range(len(bounds)-1):
    lo,hi=bounds[i],bounds[i+1]
    tot={};seen=set();first=last=None;tools=0
    for line in open(f):
        try:d=json.loads(line)
        except:continue
        ts=d.get('timestamp','')
        if not ts or not(lo<=ts<hi): continue
        first=first or ts; last=ts
        m=d.get('message') or {}
        if d.get('type')=='assistant' and isinstance(m,dict):
            tools+=sum(1 for c in m.get('content') or [] if isinstance(c,dict) and c.get('type')=='tool_use')
            if m.get('id') in seen: continue
            seen.add(m.get('id'))
            for k,v in (m.get('usage') or {}).items():
                if isinstance(v,int): tot[k]=tot.get(k,0)+v
    print(f'[{lo[11:19]}..{hi[11:19]}]',first and first[11:19],last and last[11:19],'turns',len(seen),'tools',tools,tot)
```

Author brief used (step 2), so the next run is comparable:
```
id d1c, "Two pointers on arrays", src/dsa/foundations/d1c-two-pointers.md (in manifest).
Goals: (1) sorted pair-sum with converging pointers + why skipping is safe; (2) dedupe/partition in place
with read/write pointer; (3) recognise when two pointers replaces O(n²) pair loop or a Set, state time/space.
Steppers: converging lo/hi pair-sum; slow/fast write pointer dedupe.
Previous: d1a Big-O, d1b binary search invariants. Python bridge where idioms differ.
Get build, validate, snippets clean; smoke with SMOKE_CHROME. Report block list, checks, format limits.
```

## Lab files
- `clone/`: the project clone at e82865b, with these changes:
  - d1c source
  - manifest entry
  - INDEX.md line
  - the smoke Chrome patch
  The lesson and the manifest/INDEX diff are saved in `reports/10-artifacts/`.
- `timings/baseline-2lessons.tsv`, `baseline-smoke.tsv`, `after-d1c.tsv`: the raw gate timings.
- `timings/pipeline-start`: the pipeline start time. `last.log` is the output of the last gate run.
- `usage.py`, `split.py`: the token scripts above.
