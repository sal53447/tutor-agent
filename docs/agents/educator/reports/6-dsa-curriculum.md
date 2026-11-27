summary: #6 asked for a DSA course plan in JS; proposed 7 modules / 30 lessons (d1a–d7b) after MIT 6.006 + NeetCode patterns, a growing warehouse-log search project, a 41-concept list for #5, and an assessment map; cost ~30k output / ~1.5M cache-read tokens.

# #6 DSA curriculum

## Asked
Design the DSA course for one Python engineer learning in JS, continuing d1a/d1b: outline, misconceptions, a course project, a concept list for #5, assessment (incl. find-the-bug), sources/licences, token cost. Research only.

## Tried
1. Read memory, CLAUDE.md, INDEX.md, manifest, d1a/d1b, content-format stepper kinds.
2. Compared MIT 6.006 S20, Princeton algs4, CLRS, Skiena ADM 3e, NeetCode/Tech Interview Handbook (from knowledge + 5 web searches for syllabi and licences).
3. Verified the JS misconceptions in node (`jsfacts.mjs`).
4. Summed token usage from the session jsonl.

## Found
- All sources share the spine analysis → hashing/linear → sorting → trees/heaps → graphs → DP/hard. Chosen: structure as spine, interview patterns as lessons inside; balanced trees at intuition level; oracle testing (d1d) early because find-the-bug and all graded work rest on it.
- Format gap: only array/chain/queue/timeline steppers. M4 needs `tree`, M5 `graph`, M6 a `grid/table` kind → 3 site-builder cards. d3b wants KaTeX (#3).
- Licences: Erickson CC BY 4.0 and MDN code CC0 are adaptable; OCW BY-NC-SA; algs4 code GPLv3 (don't copy); CLRS/Skiena/NeetCode cite only. ODS licence differs by edition (BY vs BY-NC-ND).
- Concept levels vary per lesson (amortized: I in d1a, M in d2a) → #5 should put level on (concept, lesson).
- Cost: 14k out + 101k cache-create + 1.24M cache-read before writing; ~30k output total.

## Didn't work
- Licence pages weren't opened directly; OCW and Erickson licences rest on site standard / mirrors. Confirm before adapting text.

## Snippets
```js
// jsfacts.mjs (node 24)
console.log("default sort:", [10,9,1,100].sort());
console.log("bool comparator:", [3,1,2,5,4,1,9,0,7,6,8,2,3].sort((a,b)=>a>b).join(","));
const m=new Map(); m.set([1,2],"x"); console.log("array key lookup:", m.get([1,2]));
const o={}; o[[1,2]]="y"; console.log("object key coerced:", Object.keys(o));
let d=0; function f(){d++; f();} try{f()}catch(e){console.log("max recursion depth ~", d)}
const s=[...Array(200)].map((_, i)=>({k:i%3,i})).sort((a,b)=>a.k-b.k); console.log("stable:", s.every((x,j)=>j==0||x.k>s[j-1].k||x.i>s[j-1].i));
console.log("2**53+1 ===2**53:", 2**53+1===2**53, " (2**31+2**31)>>1:", (2**31+2**31)>>1);
const a=[]; for(let i=0;i<1e5;i++)a.push(i); let t=performance.now(); while(a.length)a.shift(); console.log("1e5 shifts ms:", (performance.now()-t).toFixed(1));
```
```bash
# token cost of a session
f=$(ls ~/.claude/projects/*/<session-id>.jsonl); python3 -c "
import json
inp=out=cr=cc=0
for l in open('$f'):
  try: u=json.loads(l).get('message',{}).get('usage')
  except: continue
  if u: inp+=u.get('input_tokens',0); out+=u.get('output_tokens',0); cr+=u.get('cache_read_input_tokens',0); cc+=u.get('cache_creation_input_tokens',0)
print('in',inp,'out',out,'cache_read',cr,'cache_create',cc)"
```

## Lab files
- `jsfacts.mjs`: the JS fact checks above.
