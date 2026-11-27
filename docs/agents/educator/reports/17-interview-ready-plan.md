summary: #17 revised the DSA plan for interview-ready: M7 = d7a recognition, d7b bits (core), 5 timed unlabelled sets + 2 mocks (42 problems, weighted by pattern) graded with plain kind=complete + a capped read-budget Proxy; d4b intuition only + new tree-recursion lesson; d6e cut; wlog → 2 optional exercises; 30 → 37 lessons; site features F1 timed exercise (important), F2 weak-patterns, F3 capped() helper.

# #17 interview-ready plan

## Asked
Pouyan chose interview-ready in #15. Revise the #6 plan: M7 problem sets (count per pattern, which patterns, grading with today's exercise block), d4b depth, whether d6e and wlog shrink, and other M4–M6 changes. List the outline rows and the site features needed. Docs only.

## Tried
1. Read memory, the #6 educator.md and brief, card #15, the content-format exercise spec, exercise.js, progress.js and build.mjs attribute parsing.
2. Checked in node whether counted reads can grade complexity inside the 3 s sandbox (budget.mjs, then budget2.mjs with a cap).
3. Ran 2 web searches: the NeetCode 150 categories/tree list and the interleaving evidence (Rohrer, Dedrick & Burgess 2014).

## Found
- Today's exercise block can grade set problems without changes: `kind=complete`, interview-style prompt, neutral test names, 2 hints (signal question → names the pattern), `explain` names the pattern and its trap. A capped read Proxy fails O(n²) in 13 ms (n=5000), and the hash solution passes in 5 ms.
- Progress stores only passed/attempts; "Show solution" unlocks after 1 attempt. Real timing needs F1 (`budget=`, plus elapsed/hints/solution in progress). build.mjs ignores unknown attrs, so sets can carry `budget=`/`pattern=` now.
- Weights: 42 problems over 20 patterns (hashing 4; window, stack, BS, intervals/greedy, trees, graphs 3; DP 1-D/2-D, backtracking, heap, two pointers, prefix, list 2; BST, trie, topo, union-find, shortest path, bits 1). Sets open after M3/M4/M5/M6 for spacing; each set has ≥1 lookalike pair.
- d4b: intuition only; interview tree lists ask for height checks and recursion, not RB/AVL code. Added d4b "tree recursion: return what the parent needs" (high frequency); JS has no TreeMap, so teach the stand-ins.
- d6e is cut (constraints → complexity moves to d7a). wlog becomes 2 optional exercises (top-k in d4d, did-you-mean in d6d).
- Interleaving evidence: 72 % vs 38 %, d=1.05 (school maths, a WWC-reviewed RCT). The transfer to coding is judgement.

## Didn't work
- Counting reads without a cap: the brute force took 951 ms at n=2000 through the Proxy, too close to the 3 s timeout. Always throw at the cap.
- A read cap can't separate n log n from n (`[...a].sort()` reads n through the proxy).
- My first budget2 run returned null for the hash version: the harness forgot to pass `target`. Not a Proxy issue.

## Snippets
```js
// budget2.mjs — capped read budget (node 24): brute FAIL 13ms, hash pass 5ms, spread+sort passes
function capped(arr, cap){ let reads=0; return new Proxy(arr,{get(t,k,r){ if(typeof k==="string"&&/^\d+$/.test(k)&&++reads>cap) throw new Error(`read budget ${cap} exceeded: aim for O(n)`); return Reflect.get(t,k,r);} }); }
const brute=(a,t)=>{for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)if(a[i]+a[j]===t)return[i,j];return null};
const hash=(a,t)=>{const m=new Map();for(let i=0;i<a.length;i++){if(m.has(t-a[i]))return[m.get(t-a[i]),i];m.set(a[i],i)}return null};
const sorted=(a,t)=>{const b=[...a].sort((x,y)=>x-y);return b.length};
const n=5000, a=Array.from({length:n},(_, i)=>i*2), t=a[n-1]+a[n-2];
for (const [name,f] of [["brute",brute],["hash",hash],["spread+sort",sorted]]) { const t0=performance.now(); try{ console.log(name, f(capped(a,4*n),t)); }catch(e){ console.log(name, "FAIL:", e.message);} console.log("  ", (performance.now()-t0).toFixed(1),"ms"); }
```
```js
// budget.mjs — uncapped counting (n=2000): brute 3,998,000 reads 951ms; indexOf 2,000,999 reads 480ms; hash 4000 reads 1.3ms
function counted(arr){ const c={reads:0}; const p=new Proxy(arr,{get(t,k,r){ if(typeof k==="string"&&/^\d+$/.test(k)) c.reads++; return Reflect.get(t,k,r);} }); return [p,c]; }
```

## Lab files
- `budget.mjs`: uncapped read counting plus wall-clock comparisons (hash 1e5 = 18 ms; brute 3e4 with no hit = 6.4 s).
- `budget2.mjs`: the capped read-budget grader (the snippet above).
