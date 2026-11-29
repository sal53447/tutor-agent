---
id: fx3
title: Graph stepper fixture
goals: [watch BFS mark nodes on push, see Dijkstra skip stale heap entries, see Kahn's sort stop at a cycle, count components on an unplaced graph]
---

::: concept #01
## Graphs in the stepper
Fixture for `kind=graph`. Every stepper below is the output of `tests/fixtures/traces/graph.mjs`, which runs the algorithm and prints the steps.
:::

::: stepper #02 kind=graph title="BFS: visited on push"
Breadth-first search from A. A node counts as visited the moment it is pushed, so it never enters the queue twice. Badges are distances.
```json
{ "code": "function bfs(adj, s) {\n  const dist = new Map([[s, 0]]);\n  const queue = [s];\n  while (queue.length) {\n    const u = queue.shift();\n    for (const v of adj[u]) {\n      if (dist.has(v)) continue;\n      dist.set(v, dist.get(u) + 1);\n      queue.push(v);\n    }\n  }\n  return dist;\n}",
  "graph": {"directed":false,"weighted":false,"nodes":[{"id":"A","label":"A","x":0,"y":1},{"id":"B","label":"B","x":1,"y":0},{"id":"C","label":"C","x":1,"y":2},{"id":"D","label":"D","x":3,"y":0},{"id":"E","label":"E","x":3,"y":2},{"id":"F","label":"F","x":4,"y":1}],"edges":[["A","B"],["A","C"],["B","D"],["C","D"],["C","E"],["D","F"],["E","F"]]},
  "steps": [
    {"label":"Start at A","line":3,"note":"A gets distance 0 and goes in the queue. It counts as visited from this moment.","state":{"nodes":{"A":{"state":"frontier","badge":"0"}},"edges":{},"lists":{"queue":["A"]}}},
    {"label":"Pop A, push B, C","line":9,"note":"B and C are marked on the push, at distance 1.","state":{"nodes":{"A":{"state":"current"},"B":{"state":"frontier","badge":"1"},"C":{"state":"frontier","badge":"1"}},"edges":{"A-B":"tree","A-C":"tree"},"lists":{"queue":["B","C"]}}},
    {"label":"Pop B, push D","line":9,"note":"D is marked on the push, at distance 2.","state":{"nodes":{"A":{"state":"done"},"B":{"state":"current"},"D":{"state":"frontier","badge":"2"}},"edges":{"B-D":"tree"},"lists":{"queue":["C","D"]}}},
    {"label":"Pop C, push E","line":9,"note":"E is marked on the push, at distance 2. D was already queued, so the edge to it is not used (dotted).","state":{"nodes":{"B":{"state":"done"},"C":{"state":"current"},"E":{"state":"frontier","badge":"2"}},"edges":{"C-D":"rejected","C-E":"tree"},"lists":{"queue":["D","E"]}}},
    {"label":"Pop D, push F","line":9,"note":"F is marked on the push, at distance 3.","state":{"nodes":{"C":{"state":"done"},"D":{"state":"current"},"F":{"state":"frontier","badge":"3"}},"edges":{"D-F":"tree"},"lists":{"queue":["E","F"]}}},
    {"label":"Pop E","line":7,"note":"F is already visited: nothing new. Marking on push means no node enters the queue twice.","state":{"nodes":{"D":{"state":"done"},"E":{"state":"current"}},"edges":{"E-F":"rejected"},"lists":{"queue":["F"]}}},
    {"label":"Pop F","line":7,"note":"No unvisited neighbours.","state":{"nodes":{"E":{"state":"done"},"F":{"state":"current"}},"lists":{"queue":[]}}}
  ] }
```
:::

::: stepper #03 kind=graph title="Dijkstra with stale heap entries"
Shortest distances from S on a weighted directed graph. The heap never deletes an entry; a better distance pushes a new one and the old one pops later as stale.
```json
{ "code": "function dijkstra(adj, s) {\n  const dist = { [s]: 0 }, done = new Set();\n  const heap = new MinHeap([[0, s]]);\n  while (heap.size) {\n    const [d, u] = heap.pop();\n    if (done.has(u)) continue;\n    done.add(u);\n    for (const [v, w] of adj[u]) {\n      if (d + w < (dist[v] ?? Infinity)) {\n        dist[v] = d + w;\n        heap.push([dist[v], v]);\n      }\n    }\n  }\n  return dist;\n}",
  "graph": {"directed":true,"weighted":true,"nodes":[{"id":"S","label":"S","x":0,"y":1},{"id":"A","label":"A","x":2,"y":0},{"id":"B","label":"B","x":2,"y":2},{"id":"C","label":"C","x":4,"y":1}],"edges":[["S","A",4],["S","B",1],["B","A",2],["B","C",5],["A","C",1]]},
  "steps": [
    {"label":"Start","line":3,"note":"Only S has a distance. The heap holds <code>[distance, node]</code> pairs, smallest first.","state":{"nodes":{"S":{"state":"frontier","badge":"0"},"A":{"state":"idle","badge":"∞"},"B":{"state":"idle","badge":"∞"},"C":{"state":"idle","badge":"∞"}},"edges":{},"lists":{"heap":["S:0"]}}},
    {"label":"Settle S = 0","line":11,"note":"S is final at 0: no later path can be shorter. Relax A = 0 + 4 = 4, B = 0 + 1 = 1.","state":{"nodes":{"S":{"state":"current"},"A":{"state":"frontier","badge":"4"},"B":{"state":"frontier","badge":"1"}},"edges":{"S-A":"relaxed","S-B":"relaxed"},"lists":{"heap":["B:1","A:4"]},"vars":{"d":0,"u":"S"}}},
    {"label":"Settle B = 1","line":11,"note":"B is final at 1: no later path can be shorter. Relax A = 1 + 2 = 3, C = 1 + 5 = 6.","state":{"nodes":{"S":{"state":"done"},"A":{"badge":"3"},"B":{"state":"current"},"C":{"state":"frontier","badge":"6"}},"edges":{"S-A":"rejected","B-A":"relaxed","B-C":"relaxed"},"lists":{"heap":["A:3","A:4","C:6"]},"vars":{"d":1,"u":"B"}}},
    {"label":"Settle A = 3","line":11,"note":"A is final at 3: no later path can be shorter. Relax C = 3 + 1 = 4.","state":{"nodes":{"A":{"state":"current"},"B":{"state":"done"},"C":{"badge":"4"}},"edges":{"B-C":"rejected","A-C":"relaxed"},"lists":{"heap":["A:4","C:4","C:6"]},"vars":{"d":3,"u":"A"}}},
    {"label":"Pop A:4, stale","line":6,"note":"A is already settled at 3; this entry was pushed before a shorter path was found. Skip it: lazy deletion.","state":{"nodes":{"A":{"state":"done"}},"lists":{"heap":["C:4","C:6"]},"vars":{"d":4},"mark":["A"]}},
    {"label":"Settle C = 4","line":7,"note":"C is final at 4: no later path can be shorter.","state":{"nodes":{"C":{"state":"current"}},"lists":{"heap":["C:6"]},"vars":{"u":"C"}}},
    {"label":"Pop C:6, stale","line":6,"note":"C is already settled at 4; this entry was pushed before a shorter path was found. Skip it: lazy deletion.","state":{"nodes":{"C":{"state":"done"}},"lists":{"heap":[]},"vars":{"d":6},"mark":["C"]}},
    {"label":"Shortest-path tree","line":15,"note":"Each node's last relaxing edge forms the shortest-path tree. The direct edge S→A (4) lost to S→B→A (3).","state":{"vars":null,"edges":{"S-B":"chosen","B-A":"chosen","A-C":"chosen"}}}
  ] }
```
:::

::: stepper #04 kind=graph title="Kahn's topological sort"
Repeatedly take a node with in-degree 0 (the badge). E and F point at each other, so the sort gets stuck.
```json
{ "code": "function topoSort(ids, edges) {\n  const out = new Map(ids.map((n) => [n, []]));\n  const indeg = new Map(ids.map((n) => [n, 0]));\n  for (const [u, v] of edges) { out.get(u).push(v); indeg.set(v, indeg.get(v) + 1); }\n  const queue = ids.filter((n) => indeg.get(n) === 0);\n  const order = [];\n  while (queue.length) {\n    const u = queue.shift();\n    order.push(u);\n    for (const v of out.get(u)) {\n      indeg.set(v, indeg.get(v) - 1);\n      if (indeg.get(v) === 0) queue.push(v);\n    }\n  }\n  return order.length === ids.length ? order : null; // null: a cycle\n}",
  "graph": {"directed":true,"weighted":false,"nodes":[{"id":"A","label":"A","x":0,"y":1},{"id":"B","label":"B","x":1,"y":0},{"id":"C","label":"C","x":1,"y":2},{"id":"D","label":"D","x":2,"y":1},{"id":"E","label":"E","x":3,"y":0},{"id":"F","label":"F","x":4,"y":2}],"edges":[["A","B"],["A","C"],["B","D"],["C","D"],["D","E"],["E","F"],["F","E"]]},
  "steps": [
    {"label":"Count in-degrees","line":4,"note":"Each badge is the number of edges still coming into that node.","state":{"nodes":{"A":{"state":"idle","badge":"0"},"B":{"state":"idle","badge":"1"},"C":{"state":"idle","badge":"1"},"D":{"state":"idle","badge":"2"},"E":{"state":"idle","badge":"2"},"F":{"state":"idle","badge":"1"}},"edges":{},"lists":{"queue":[],"order":[]}}},
    {"label":"Queue the sources","line":5,"note":"Only A has in-degree 0: nothing has to come before it.","state":{"nodes":{"A":{"state":"frontier"}},"lists":{"queue":["A"]},"mark":["A"]}},
    {"label":"Take A","line":12,"note":"Remove A's outgoing edges (dotted) and lower each target's in-degree. B and C reach 0 and join the queue.","state":{"nodes":{"A":{"state":"current"},"B":{"state":"frontier","badge":"0"},"C":{"state":"frontier","badge":"0"}},"edges":{"A-B":"rejected","A-C":"rejected"},"lists":{"queue":["B","C"],"order":["A"]}}},
    {"label":"Take B","line":11,"note":"Remove B's outgoing edges (dotted) and lower each target's in-degree. Nothing reaches 0.","state":{"nodes":{"A":{"state":"done"},"B":{"state":"current"},"D":{"badge":"1"}},"edges":{"B-D":"rejected"},"lists":{"queue":["C"],"order":["A","B"]}}},
    {"label":"Take C","line":12,"note":"Remove C's outgoing edges (dotted) and lower each target's in-degree. D reaches 0 and joins the queue.","state":{"nodes":{"B":{"state":"done"},"C":{"state":"current"},"D":{"state":"frontier","badge":"0"}},"edges":{"C-D":"rejected"},"lists":{"queue":["D"],"order":["A","B","C"]}}},
    {"label":"Take D","line":11,"note":"Remove D's outgoing edges (dotted) and lower each target's in-degree. Nothing reaches 0.","state":{"nodes":{"C":{"state":"done"},"D":{"state":"current"},"E":{"badge":"1"}},"edges":{"D-E":"rejected"},"lists":{"queue":[],"order":["A","B","C","D"]}}},
    {"label":"Stuck: a cycle","line":15,"note":"The queue is empty but E and F still have in-degree 1: each waits for the other. 4 of 6 nodes sorted, so there is no topological order.","state":{"nodes":{"D":{"state":"done"}},"edges":{"E-F":"back","F-E":"back"},"mark":["E","F"]}}
  ] }
```
:::

::: stepper #05 kind=graph title="Connected components"
Count components with one DFS per unseen node. The graph gives no coordinates, so its nodes sit on a circle.
```json
{ "code": "let count = 0;\nfor (const s of ids) {\n  if (seen.has(s)) continue;\n  count++;\n  dfs(s);  // marks everything reachable from s\n}",
  "graph": {"directed":false,"weighted":false,"nodes":[{"id":"A","label":"A"},{"id":"B","label":"B"},{"id":"C","label":"C"},{"id":"D","label":"D"},{"id":"E","label":"E"}],"edges":[["B","A"],["C","B"],["C","A"],["E","D"]]},
  "steps": [
    {"label":"All white","line":1,"note":"No node seen yet. The graph has no coordinates, so the nodes sit on a circle.","state":{"nodes":{"A":{"state":"white"},"B":{"state":"white"},"C":{"state":"white"},"D":{"state":"white"},"E":{"state":"white"}},"edges":{},"vars":{"count":0}}},
    {"label":"Component 1 from A","line":5,"note":"<code>dfs(A)</code> reaches A, B, C. The long-dash edge closes a cycle: it leads to a node already seen.","state":{"nodes":{"A":{"state":"black","badge":"#1"},"B":{"state":"black","badge":"#1"},"C":{"state":"black","badge":"#1"}},"edges":{"A-B":"tree","B-C":"tree","C-A":"back"},"vars":{"count":1},"mark":["A","B","C"]}},
    {"label":"Component 2 from D","line":5,"note":"<code>dfs(D)</code> reaches D, E.","state":{"nodes":{"D":{"state":"black","badge":"#2"},"E":{"state":"black","badge":"#2"}},"edges":{"D-E":"tree"},"vars":{"count":2},"mark":["D","E"]}}
  ] }
```
:::
