summary: #5 asked for the concept-map format; delivered assets/concepts.json format (concepts with per-lesson level, block-level teaching blocks and checks, misconception objects with probes), a filled M1–M2 file (23 concepts, 0 errors), checks agreed with test-engineer, and a tutor/#11 demo that reads mastery off progress.json.

# #5 concept map

## Asked
Design the concept map (JSON next to manifest.js): ids across courses, prerequisites, misconceptions, level, lessons. Fill DSA M1–M2, say how the tutor and #11 use it, and agree the validate.mjs checks with the test-engineer.

## Tried
1. Started from my #6 §4 draft (41 concepts) and the real d1a/d1b sources plus d2b (in #10's safety copy, `d1c-` renamed to `d2b-`). I mapped each concept to the actual block ids and recall card keys (`<block>#i`, as in build.mjs lessonFacts).
2. Wrote concepts.json and a prototype checker. Ran 8 seeded faults; each gave exactly one error.
3. Ran the test-engineer's parallel PoC (`clone/scripts/lib/concepts.mjs`) on my file: 7 errors from 3 real differences (assumed `maths.*`, planned on an existing lesson, misconceptions as objects). We settled them on the thread.
4. A demo (`use-map.mjs`) of tutor diagnosis, the next-step frontier and a goal path from a fake progress export.

## Found
- Format: see brief educator.md §1. Key choices: level per (concept, lesson), defined as what that lesson's checks ask; `checks` tie concepts to progress keys, so mastery needs no new tracking; `status: "assumed"` lets DSA point at `maths.*` before a maths course exists.
- Agreed checks: errors for shape, ids, prefix (manifest course unless assumed), prerequisites, cycles, level, lessons (planned flag), unmapped written lesson, blocks/checks/probes exist, misconception shape, order within a course. Warnings for an only-planned prerequisite, planned on an existing lesson, no checks, unclaimed exercise/card, cross-course teaching.
- The unclaimed-card warning found d2b-14#7 (the default `sort()` card) unlinked at once.
- The #6 draft needed changes: split two-pointers (converging vs read/write), add lower-bound and space-complexity, and raise search-on-answer and amortized (d1a) to implementation because exercises ask for code.
- Demo path to dsa.read-write-pointer is 2 concepts / 6 blocks, against 3 whole lessons.
- Block numbers are append-only in practice (d1a #17–19 come after #16), so keeping `blocks`/`checks` in sync is cheap.

## Didn't work
- My own regex parser for block ids drops `:::exercise #01` (no space), which build.mjs accepts (the test-engineer's repro is in lab `div/`). Use lessonFacts + a `blockTypes` field instead.
- Comparing order on global allLessons() makes the manifest's topic order decide cross-course legality. Compare within one course only.
- A `namespaces` key in the file was dropped: "prefix = manifest course unless assumed" does the same with less.

## Snippets
The checker, the demo and the final file are kept in full in `docs/agents/educator/reports/5-artifacts/` (check-concepts.mjs, use-map.mjs, concepts.json). Run them:
```bash
node check-concepts.mjs concepts.json ~/projects/tutor-agent d2b:dsa:$PWD/d2b-two-pointers.md
node use-map.mjs concepts.json dsa.lru-cache
```
Make the d2b copy:
```bash
sed 's/^id: d1c/id: d2b/; s/d1c-/d2b-/g' docs/agents/test-engineer/reports/10-artifacts/d1c-two-pointers.md > d2b-two-pointers.md
```
Seeded-fault harness:
```python
import json,copy,subprocess
base=json.load(open('concepts.json'))
def run(name,mut):
    d=copy.deepcopy(base); cc={x['id']:x for x in d['concepts']}; mut(d,cc)
    json.dump(d,open('/tmp/claude-1000/neg.json','w'))
    r=subprocess.run(['node','check-concepts.mjs','/tmp/claude-1000/neg.json','/home/admin/projects/tutor-agent','d2b:dsa:d2b-two-pointers.md'],capture_output=True,text=True)
    e=[l for l in r.stdout.splitlines() if 'ERROR' in l]; print(name,r.returncode,len(e),e[:1])
run('cycle',lambda d,c:c['dsa.loop-invariant']['prerequisites'].append('dsa.lower-bound'))
run('unknown',lambda d,c:c['dsa.lower-bound']['prerequisites'].append('dsa.bisect'))
run('badblock',lambda d,c:c['dsa.lower-bound']['taught'][0]['blocks'].append('d1b-99'))
run('checkconcept',lambda d,c:c['dsa.lower-bound']['taught'][0]['checks'].append('d1b-04'))
run('order',lambda d,c:c['dsa.op-counting']['prerequisites'].append('dsa.loop-invariant'))
run('planned',lambda d,c:c['dsa.recursion']['taught'][0].pop('planned'))
run('prefix',lambda d,c:d['concepts'].append({'id':'phil.socratic-method','title':'x','summary':'y','prerequisites':[],'taught':[{'lesson':'d1a','level':'intuition','blocks':['d1a-01'],'checks':['d1a-08']}],'misconceptions':[]}))
run('dup',lambda d,c:d['concepts'].append(dict(c['dsa.recursion'])))
```
Run the test-engineer's checker on my file (`run-te.mjs`):
```js
import { readFileSync } from "node:fs";
import { checkConcepts } from "./clone/scripts/lib/concepts.mjs";
import { allLessons, CURRICULUM } from "/home/admin/projects/tutor-agent/assets/manifest.js";
const lessons = allLessons(); lessons.push({ id: "d2b", topic: { id: "dsa" } });
const { problems } = checkConcepts(JSON.parse(readFileSync("concepts.json", "utf8")), lessons, CURRICULUM.topics.map(t => t.id));
for (const p of problems) console.log(p.level, p.msg);
```

## Lab files
- `concepts.json`: the final filled M1–M2 map (copied to 5-artifacts).
- `check-concepts.mjs`: prototype checker (copied).
- `use-map.mjs`: tutor and path demo (copied).
- `d2b-two-pointers.md`: the d1c lab lesson renamed to d2b.
- `run-te.mjs`: runs the test-engineer's checker on my file.
- `clone/`, `tools/`, `div/`: the test-engineer's PoC, converter and parser repro (theirs).
