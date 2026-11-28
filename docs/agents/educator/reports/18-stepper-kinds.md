summary: #18 asked which stepper kinds M4–M6 need: tree (9 lessons), graph (5) and grid (DP tables plus grid BFS, 5), all MVP; 1-D DP stays on array; structure written once per stepper; split tree+base → graph → grid; sample traces generated in node.

# #18 stepper kinds

## Asked
What must M4–M6 (#25–#27) show step by step that queue/chain/timeline/array can't? For each new kind: lessons, states and moves, sample step sequences. Which kinds are MVP, and should the card be split?

## Tried
1. Read memory, the #6 and #17 outline rows, cards #25–#27, the content-format stepper spec and `assets/runtime/widgets/stepper.js`.
2. Mapped each M4–M6 lesson to the visual it needs, and checked whether `array`/`chain` could fake it.
3. Generated the sample sequences from real algorithms in node (`traces.mjs`), so the step lists in the brief are correct. Measured the JSON size of a structure written once vs repeated on every step.

## Found
- `chain` lays nodes out in columns of 4, so it can't show a tree's shape. Nothing draws graphs or 2-D tables.
- **tree**: two input forms, `level` (LeetCode level order with nulls, which is also a heap's backing array) and `nodes` with `parent` (n-ary, tries, decision/recursion trees, union-find forests). `showArray` puts the backing array under a heap, with the same marks on both. Used by d4a–d4e, d5c, d6a, d6c.
- **graph**: the author places nodes with x/y; steps set node states and badges and edge states (tree/relaxed/rejected/back); side lists hold the queue/heap/order. Used by d5a, d5b, d5d, d5e.
- **grid**: one kind for DP tables (headers, deps arrows, traceback path) and grid graphs (islands, multi-source BFS, word search, N-queens). Used by d5a, d6a, d6d, plus optional uses.
- 1-D DP (d6c) works with `array` today.
- Shared base: side panel `lists`, each step merged over the previous one, validator checks ids. A 7-step BFS takes 1846 chars with the structure written once vs 2815 when it's repeated on every step (1.5×, and the gap grows with steps).
- Verified traces: heap push 2 into [3,5,4,9,8,7] → [2,5,3,9,8,7,4] in 7 steps; Dijkstra S→A4, S→B1, B→A2, B→C5, A→C1 → S0 A3 B1 C4 with 2 stale pops; LCS(ABCB,BDCB) = BCB (3), traceback (4,4)(3,3)(2,2)(2,1); rotting oranges [[2,1,1],[1,1,0],[0,1,1]] = 4.
- Recommendation: 3 cards, tree + base → graph → grid. Can wait: predict-next-step mode, intervals kind, tweening, auto graph layout.

## Didn't work
- My first size measure spread the graph structure into `state` and overwrote `state.nodes`, which made the repeated version look smaller. Fixed by putting the structure under its own key.

## Snippets
```js
// Generate stepper traces from real algorithms in the proposed state shapes, so the brief's examples are correct.
const out = {};
// 1. Heap push 2 into [3,5,4,9,8,7] (min-heap) — tree kind, level-order + array strip
{ const a=[3,5,4,9,8,7]; const steps=[];
  steps.push({label:"Before push",state:{level:[...a],showArray:true}});
  a.push(2); let i=a.length-1;
  steps.push({label:"Append at end",line:2,state:{level:[...a],showArray:true,mark:[i],pointers:{i}}});
  while(i>0){ const p=(i-1)>>1;
    steps.push({label:`Compare with parent`,line:4,state:{level:[...a],showArray:true,mark:[i,p],pointers:{i,p}}});
    if(a[p]<=a[i]) break; [a[p],a[i]]=[a[i],a[p]]; i=p;
    steps.push({label:"Swap up",line:5,state:{level:[...a],showArray:true,mark:[i],pointers:{i}}}); }
  steps.push({label:"Heap again",state:{level:[...a],showArray:true}});
  out.heap=steps; }
// 2. BFS on a small graph, visited-on-push
{ const adj={A:["B","C"],B:["D"],C:["D","E"],D:["F"],E:["F"],F:[]}; const steps=[]; const dist={A:0}, q=["A"], seen=new Set(["A"]);
  steps.push({label:"Start at A",state:{nodes:{A:{state:"frontier",badge:"0"}},lists:{queue:[...q]}}});
  const ns=()=>Object.fromEntries(Object.keys(adj).filter(k=>seen.has(k)).map(k=>[k,{state:q.includes(k)?"frontier":"done",badge:String(dist[k])}]));
  while(q.length){ const u=q.shift(); const added=[];
    for(const v of adj[u]) if(!seen.has(v)){seen.add(v);dist[v]=dist[u]+1;q.push(v);added.push(v);}
    const n=ns(); n[u]={...n[u],state:"current"};
    steps.push({label:`Pop ${u}`+(added.length?`, push ${added}`:""),state:{nodes:n,edges:Object.fromEntries(added.map(v=>[`${u}-${v}`,"tree"])),lists:{queue:[...q]}}}); }
  out.bfs=steps; }
// 3. Dijkstra
{ const g={S:{A:4,B:1},B:{A:2,C:5},A:{C:1},C:{}}; const d={S:0,A:Infinity,B:Infinity,C:Infinity}; const done=new Set(); const steps=[]; let pq=[[0,"S"]];
  const badge=()=>Object.fromEntries(Object.keys(d).map(k=>[k,{badge:d[k]===Infinity?"∞":String(d[k]),state:done.has(k)?"done":"idle"}]));
  steps.push({label:"Init",state:{nodes:badge(),lists:{heap:pq.map(([x,v])=>`${v}:${x}`)}}});
  while(pq.length){ pq.sort((x,y)=>x[0]-y[0]); const [du,u]=pq.shift(); if(done.has(u)){steps.push({label:`Pop stale ${u}:${du}`,state:{nodes:badge(),lists:{heap:pq.map(([x,v])=>`${v}:${x}`)}}});continue;} done.add(u);
    const rel={};
    for(const [v,w] of Object.entries(g[u])){ if(du+w<d[v]){d[v]=du+w;pq.push([d[v],v]);rel[`${u}-${v}`]="relaxed";} else rel[`${u}-${v}`]="rejected"; }
    const n=badge(); n[u].state="current";
    steps.push({label:`Settle ${u}=${du}`,state:{nodes:n,edges:rel,lists:{heap:pq.map(([x,v])=>`${v}:${x}`)}}}); }
  out.dijkstra=steps; out.dijkstraFinal=d; }
// 4. LCS table "ABCB" vs "BDCB" — grid kind
{ const s="ABCB", t="BDCB"; const m=s.length,n=t.length; const dp=Array.from({length:m+1},()=>Array(n+1).fill(0)); const steps=[];
  for(let i=1;i<=m;i++){ for(let j=1;j<=n;j++){ dp[i][j]= s[i-1]===t[j-1]? dp[i-1][j-1]+1 : Math.max(dp[i-1][j],dp[i][j-1]); } }
  out.lcs={table:dp, len:dp[m][n]};
  // traceback
  let i=m,j=n,path=[],lcs=""; while(i>0&&j>0){ path.push([i,j]); if(s[i-1]===t[j-1]){lcs=s[i-1]+lcs;i--;j--;} else if(dp[i-1][j]>=dp[i][j-1]) i--; else j--; } out.lcs.path=path; out.lcs.str=lcs; }
// 5. Grid multi-source BFS (rotting oranges)
{ const g=[[2,1,1],[1,1,0],[0,1,1]]; const R=3,C=3; let wave=g.map(r=>r.map(v=>v===2?0:null)); let q=[]; g.forEach((r,i)=>r.forEach((v,j)=>{if(v===2)q.push([i,j])}));
  const waves=[JSON.parse(JSON.stringify(wave))]; let t=0; while(q.length){ const nq=[]; for(const [i,j] of q) for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=i+di,b=j+dj; if(a>=0&&b>=0&&a<R&&b<C&&g[a][b]===1&&wave[a][b]===null){wave[a][b]=t+1;nq.push([a,b]);}} if(nq.length){t++;waves.push(JSON.parse(JSON.stringify(wave)));} q=nq; }
  out.rot={minutes:t,waves:waves.length}; }
console.log(JSON.stringify({heapSteps:out.heap.length,heapLast:out.heap.at(-1).state.level, bfs:out.bfs.map(s=>s.label), dijkstra:out.dijkstra.map(s=>s.label+" heap="+s.state.lists.heap.join(",")), dfinal:out.dijkstraFinal, lcs:out.lcs, rot:out.rot},null,0).replace(/\],"/g,'],\n"'));
// size: full graph structure repeated per step vs static
const structure={nodes:[["A",0,0],["B",1,0],["C",1,1],["D",2,0],["E",2,1],["F",3,0]],edges:[["A","B"],["A","C"],["B","D"],["C","D"],["C","E"],["D","F"],["E","F"]]};
const dyn=JSON.stringify(out.bfs).length, rep=JSON.stringify(out.bfs.map(s=>({...s,state:{...s.state,...structure}}))).length;
console.log("bfs json chars: static structure + per-step marks =",dyn+JSON.stringify(structure).length," vs structure repeated each step =",rep);
const rep2=JSON.stringify(out.bfs.map(s=>({...s,state:{...s.state,graph:structure}}))).length;
console.log("fixed: static =",dyn+JSON.stringify(structure).length," repeated =",rep2);
```

## Lab files
- `traces.mjs`: generates heap, BFS, Dijkstra, LCS and rotting-orange traces in the proposed state shapes, and the size comparison (the full script is above).
