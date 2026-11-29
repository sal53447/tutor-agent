// Trace generator for tests/fixtures/pages/fx3-graph.md: each algorithm below runs for real and
// records full states; `toSteps` turns them into carry-over steps. Run: node tests/fixtures/traces/graph.mjs
// and paste each printed ```json fence into the matching stepper of fx3-graph.md.
import { toSteps, recorder, fence } from "./steps.mjs";

// Undirected adjacency (neighbours in edge-list order) from [u, v] pairs.
function undirected(ids, edges) {
  const adj = Object.fromEntries(ids.map((id) => [id, []]));
  for (const [u, v] of edges) { adj[u].push(v); adj[v].push(u); }
  return adj;
}

// 1. BFS, marking a node visited when it is pushed (not when it is popped). Badges are distances.
function bfs() {
  const code = [
    "function bfs(adj, s) {",
    "  const dist = new Map([[s, 0]]);",
    "  const queue = [s];",
    "  while (queue.length) {",
    "    const u = queue.shift();",
    "    for (const v of adj[u]) {",
    "      if (dist.has(v)) continue;",
    "      dist.set(v, dist.get(u) + 1);",
    "      queue.push(v);",
    "    }",
    "  }",
    "  return dist;",
    "}",
  ].join("\n");
  const graph = {
    directed: false, weighted: false,
    nodes: [
      { id: "A", label: "A", x: 0, y: 1 }, { id: "B", label: "B", x: 1, y: 0 }, { id: "C", label: "C", x: 1, y: 2 },
      { id: "D", label: "D", x: 3, y: 0 }, { id: "E", label: "E", x: 3, y: 2 }, { id: "F", label: "F", x: 4, y: 1 },
    ],
    edges: [["A", "B"], ["A", "C"], ["B", "D"], ["C", "D"], ["C", "E"], ["D", "F"], ["E", "F"]],
  };
  const adj = undirected(graph.nodes.map((n) => n.id), graph.edges);
  const { snaps, snap } = recorder();
  const s = "A";
  const dist = new Map([[s, 0]]), parent = new Map([[s, null]]), queue = [s], popped = new Set();
  const edges = {};
  const st = (u, extra = {}) => ({
    nodes: Object.fromEntries([...dist.keys()].map((k) => [k, {
      state: k === u ? "current" : popped.has(k) ? "done" : "frontier", badge: String(dist.get(k)) }])),
    edges: { ...edges }, lists: { queue: [...queue] }, ...extra,
  });
  snap("Start at A", 3, st(null), "A gets distance 0 and goes in the queue. It counts as visited from this moment.");
  while (queue.length) {
    const u = queue.shift();
    const pushed = [], skipped = [];
    for (const v of adj[u]) {
      if (dist.has(v)) {
        const k = `${u}-${v}`, r = `${v}-${u}`;
        if (parent.get(u) !== v && !(k in edges) && !(r in edges)) { edges[k] = "rejected"; skipped.push(v); }
        continue;
      }
      dist.set(v, dist.get(u) + 1);
      parent.set(v, u);
      edges[`${u}-${v}`] = "tree";
      queue.push(v);
      pushed.push(v);
    }
    const label = `Pop ${u}` + (pushed.length ? `, push ${pushed.join(", ")}` : "");
    const note = pushed.length
      ? `${pushed.join(" and ")} ${pushed.length > 1 ? "are" : "is"} marked on the push, at distance ${dist.get(u) + 1}.`
        + (skipped.length ? ` ${skipped.join(", ")} was already queued, so the edge to it is not used (dotted).` : "")
      : skipped.length
        ? `${skipped.join(", ")} is already visited: nothing new. Marking on push means no node enters the queue twice.`
        : "No unvisited neighbours.";
    popped.add(u);
    snap(label, pushed.length ? 9 : 7, st(u), note);
  }
  return { code, graph, steps: toSteps(snaps) };
}

// 2. Dijkstra with a lazy-deletion heap: an improved distance pushes a new entry, the old one pops later as stale.
function dijkstra() {
  const code = [
    "function dijkstra(adj, s) {",
    "  const dist = { [s]: 0 }, done = new Set();",
    "  const heap = new MinHeap([[0, s]]);",
    "  while (heap.size) {",
    "    const [d, u] = heap.pop();",
    "    if (done.has(u)) continue;",
    "    done.add(u);",
    "    for (const [v, w] of adj[u]) {",
    "      if (d + w < (dist[v] ?? Infinity)) {",
    "        dist[v] = d + w;",
    "        heap.push([dist[v], v]);",
    "      }",
    "    }",
    "  }",
    "  return dist;",
    "}",
  ].join("\n");
  const graph = {
    directed: true, weighted: true,
    nodes: [{ id: "S", label: "S", x: 0, y: 1 }, { id: "A", label: "A", x: 2, y: 0 }, { id: "B", label: "B", x: 2, y: 2 }, { id: "C", label: "C", x: 4, y: 1 }],
    edges: [["S", "A", 4], ["S", "B", 1], ["B", "A", 2], ["B", "C", 5], ["A", "C", 1]],
  };
  const adj = Object.fromEntries(graph.nodes.map((n) => [n.id, []]));
  for (const [u, v, w] of graph.edges) adj[u].push([v, w]);
  const { snaps, snap } = recorder();
  const s = "S";
  const dist = { [s]: 0 }, via = {}, done = new Set();
  let heap = [[0, s]];
  const edges = {};
  const st = (u, extra = {}) => ({
    nodes: Object.fromEntries(graph.nodes.map(({ id }) => [id, {
      state: id === u ? "current" : done.has(id) ? "done" : id in dist ? "frontier" : "idle",
      badge: id in dist ? String(dist[id]) : "∞" }])),
    edges: { ...edges }, lists: { heap: heap.map(([d, v]) => `${v}:${d}`) }, ...extra,
  });
  snap("Start", 3, st(null), "Only S has a distance. The heap holds <code>[distance, node]</code> pairs, smallest first.");
  while (heap.length) {
    heap.sort((a, b) => a[0] - b[0]);
    const [d, u] = heap.shift();
    if (done.has(u)) {
      snap(`Pop ${u}:${d}, stale`, 6, st(null, { vars: { d, u }, mark: [u] }),
        `${u} is already settled at ${dist[u]}; this entry was pushed before a shorter path was found. Skip it: lazy deletion.`);
      continue;
    }
    done.add(u);
    const better = [], worse = [];
    for (const [v, w] of adj[u]) {
      if (d + w < (dist[v] ?? Infinity)) {
        if (via[v]) edges[`${via[v]}-${v}`] = "rejected";
        dist[v] = d + w;
        via[v] = u;
        heap.push([dist[v], v]);
        edges[`${u}-${v}`] = "relaxed";
        better.push(`${v} = ${d} + ${w} = ${dist[v]}`);
      } else {
        edges[`${u}-${v}`] = "rejected";
        worse.push(`${v}: ${d} + ${w} = ${d + w} is not below ${dist[v]}`);
      }
    }
    heap.sort((a, b) => a[0] - b[0]);
    const note = `${u} is final at ${d}: no later path can be shorter.`
      + (better.length ? ` Relax ${better.join(", ")}.` : "")
      + (worse.length ? ` ${worse.join("; ")}.` : "");
    snap(`Settle ${u} = ${d}`, better.length ? 11 : 7, st(u, { vars: { d, u } }), note);
  }
  for (const [v, u] of Object.entries(via)) edges[`${u}-${v}`] = "chosen";
  snap("Shortest-path tree", 15, st(null),
    "Each node's last relaxing edge forms the shortest-path tree. The direct edge S→A (4) lost to S→B→A (3).");
  return { code, graph, steps: toSteps(snaps) };
}

// 3. Kahn's topological sort on a graph with a cycle E ⇄ F: the queue runs dry with nodes left over.
function kahn() {
  const code = [
    "function topoSort(ids, edges) {",
    "  const out = new Map(ids.map((n) => [n, []]));",
    "  const indeg = new Map(ids.map((n) => [n, 0]));",
    "  for (const [u, v] of edges) { out.get(u).push(v); indeg.set(v, indeg.get(v) + 1); }",
    "  const queue = ids.filter((n) => indeg.get(n) === 0);",
    "  const order = [];",
    "  while (queue.length) {",
    "    const u = queue.shift();",
    "    order.push(u);",
    "    for (const v of out.get(u)) {",
    "      indeg.set(v, indeg.get(v) - 1);",
    "      if (indeg.get(v) === 0) queue.push(v);",
    "    }",
    "  }",
    "  return order.length === ids.length ? order : null; // null: a cycle",
    "}",
  ].join("\n");
  const graph = {
    directed: true, weighted: false,
    nodes: [
      { id: "A", label: "A", x: 0, y: 1 }, { id: "B", label: "B", x: 1, y: 0 }, { id: "C", label: "C", x: 1, y: 2 },
      { id: "D", label: "D", x: 2, y: 1 }, { id: "E", label: "E", x: 3, y: 0 }, { id: "F", label: "F", x: 4, y: 2 },
    ],
    edges: [["A", "B"], ["A", "C"], ["B", "D"], ["C", "D"], ["D", "E"], ["E", "F"], ["F", "E"]],
  };
  const ids = graph.nodes.map((n) => n.id);
  const { snaps, snap } = recorder();
  const out = new Map(ids.map((n) => [n, []]));
  const indeg = new Map(ids.map((n) => [n, 0]));
  for (const [u, v] of graph.edges) { out.get(u).push(v); indeg.set(v, indeg.get(v) + 1); }
  const order = [], edges = {};
  let queue = [];
  const st = (u, extra = {}) => ({
    nodes: Object.fromEntries(ids.map((id) => [id, {
      state: id === u ? "current" : order.includes(id) ? "done" : queue.includes(id) ? "frontier" : "idle",
      badge: String(indeg.get(id)) }])),
    edges: { ...edges }, lists: { queue: [...queue], order: [...order] }, ...extra,
  });
  snap("Count in-degrees", 4, st(null), "Each badge is the number of edges still coming into that node.");
  queue = ids.filter((n) => indeg.get(n) === 0);
  snap("Queue the sources", 5, st(null, { mark: [...queue] }), `Only ${queue.join(", ")} has in-degree 0: nothing has to come before it.`);
  while (queue.length) {
    const u = queue.shift();
    order.push(u);
    const freed = [];
    for (const v of out.get(u)) {
      indeg.set(v, indeg.get(v) - 1);
      edges[`${u}-${v}`] = "rejected";
      if (indeg.get(v) === 0) { queue.push(v); freed.push(v); }
    }
    const note = `Remove ${u}'s outgoing edges (dotted) and lower each target's in-degree.`
      + (freed.length ? ` ${freed.join(" and ")} reach${freed.length > 1 ? "" : "es"} 0 and join${freed.length > 1 ? "" : "s"} the queue.` : " Nothing reaches 0.");
    snap(`Take ${u}`, freed.length ? 12 : 11, st(u), note);
  }
  const left = ids.filter((n) => !order.includes(n));
  for (const [u, v] of graph.edges) if (left.includes(u) && left.includes(v)) edges[`${u}-${v}`] = "back";
  snap("Stuck: a cycle", 15, st(null, { mark: left }),
    `The queue is empty but ${left.join(" and ")} still have in-degree 1: each waits for the other. ${order.length} of ${ids.length} nodes sorted, so there is no topological order.`);
  return { code, graph, steps: toSteps(snaps) };
}

// 4. Connected components by DFS on a graph with no x/y (drawn on a circle). Traversal keys follow the walk,
// so "A-B" names the edge listed as ["B", "A"]. White/grey/black: unseen / on the stack / finished.
function components() {
  const code = [
    "let count = 0;",
    "for (const s of ids) {",
    "  if (seen.has(s)) continue;",
    "  count++;",
    "  dfs(s);  // marks everything reachable from s",
    "}",
  ].join("\n");
  const graph = {
    directed: false, weighted: false,
    nodes: ["A", "B", "C", "D", "E"].map((id) => ({ id, label: id })),
    edges: [["B", "A"], ["C", "B"], ["C", "A"], ["E", "D"]],
  };
  const ids = graph.nodes.map((n) => n.id);
  const adj = undirected(ids, graph.edges);
  const { snaps, snap } = recorder();
  const color = Object.fromEntries(ids.map((id) => [id, "white"])), comp = {}, edges = {};
  const st = (extra = {}) => ({
    nodes: Object.fromEntries(ids.map((id) => [id, comp[id] ? { state: color[id], badge: `#${comp[id]}` } : { state: color[id] }])),
    edges: { ...edges }, vars: { count }, ...extra,
  });
  let count = 0;
  snap("All white", 1, st(), "No node seen yet. The graph has no coordinates, so the nodes sit on a circle.");
  const dfs = (u, from) => {
    color[u] = "grey";
    comp[u] = count;
    for (const v of adj[u]) {
      if (v === from) continue;
      const known = `${u}-${v}` in edges || `${v}-${u}` in edges;
      if (color[v] === "white") { edges[`${u}-${v}`] = "tree"; dfs(v, u); }
      else if (!known) edges[`${u}-${v}`] = "back";
    }
    color[u] = "black";
  };
  for (const s of ids) {
    if (color[s] !== "white") continue;
    count++;
    dfs(s, null);
    const members = ids.filter((id) => comp[id] === count);
    snap(`Component ${count} from ${s}`, 5, st({ mark: members }),
      `<code>dfs(${s})</code> reaches ${members.join(", ")}.` + (Object.values(edges).includes("back") && count === 1 ? " The long-dash edge closes a cycle: it leads to a node already seen." : ""));
  }
  return { code, graph, steps: toSteps(snaps) };
}

export const TRACES = {
  "02 BFS": bfs(),
  "03 Dijkstra": dijkstra(),
  "04 Kahn": kahn(),
  "05 components": components(),
};

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const [name, spec] of Object.entries(TRACES)) console.log(`// #${name} (${spec.steps.length} steps)\n${fence(spec)}\n`);
}
