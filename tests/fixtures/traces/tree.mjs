// Trace generator for tests/fixtures/pages/fx2-tree.md: each algorithm below runs for real and
// records full states; `toSteps` turns them into carry-over steps (only what changed, `null`
// removes, `mark`/`active` restated every step). Run: node tests/fixtures/traces/tree.mjs
// and paste each printed ```json fence into the matching stepper of fx2-tree.md.

const isPlain = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const ONE_STEP = ["mark", "active"];

// What changed from a (full) to b (full): plain objects recurse, arrays/scalars replace, null removes.
function diff(a, b) {
  const out = {};
  for (const k of Object.keys(a)) if (!(k in b)) out[k] = null;
  for (const [k, v] of Object.entries(b)) {
    if (isPlain(v) && isPlain(a[k])) {
      const d = diff(a[k], v);
      if (Object.keys(d).length) out[k] = d;
    } else if (JSON.stringify(v) !== JSON.stringify(a[k])) out[k] = v;
  }
  return out;
}

function toSteps(snaps) {
  let prev = {};
  return snaps.map(({ label, line, note, state }) => {
    const carried = Object.fromEntries(Object.entries(state).filter(([k]) => !ONE_STEP.includes(k)));
    const d = diff(prev, carried);
    for (const k of ONE_STEP) if (state[k] !== undefined) d[k] = state[k];
    prev = carried;
    const step = { label, line };
    if (note) step.note = note;
    step.state = d;
    return step;
  });
}

const clone = (v) => JSON.parse(JSON.stringify(v));

function recorder() {
  const snaps = [];
  return { snaps, snap: (label, line, state, note) => snaps.push({ label, line, note, state: clone(state) }) };
}

// A TreeNode tree from LeetCode level order; each node remembers its index in `level` as `key`.
function fromLevel(level) {
  const mk = (i) => ({ val: level[i], key: String(i), left: null, right: null });
  const root = mk(0), q = [root];
  let i = 1;
  while (q.length && i < level.length) {
    const n = q.shift();
    for (const side of ["left", "right"]) {
      if (i < level.length && level[i] != null) { n[side] = mk(i); q.push(n[side]); }
      i++;
    }
  }
  return root;
}

// 1. Min-heap push 2 into [3,5,4,9,8,7]: sift-up, keys = array indices.
function heapPush() {
  const code = [
    "push(x) {",
    "  this.a.push(x);",
    "  let i = this.a.length - 1;",
    "  while (i > 0) {",
    "    const p = (i - 1) >> 1;",
    "    if (this.a[p] <= this.a[i]) break;",
    "    [this.a[p], this.a[i]] = [this.a[i], this.a[p]];",
    "    i = p;",
    "  }",
    "}",
  ].join("\n");
  const { snaps, snap } = recorder();
  const a = [3, 5, 4, 9, 8, 7], x = 2;
  snap("A valid min-heap", 1, { level: [...a], showArray: true, vars: { x } },
    "Every parent is ≤ its children. The tree is a picture of the array: the children of <code>i</code> sit at <code>2i+1</code> and <code>2i+2</code>.");
  a.push(x);
  let i = a.length - 1;
  snap("Append at the end", 3, { level: [...a], showArray: true, vars: { x, i }, pointers: { i }, mark: [i] },
    `The new value takes the first free slot, index ${i}. The shape stays complete.`);
  while (i > 0) {
    const p = (i - 1) >> 1;
    snap("Compare with parent", 6, { level: [...a], showArray: true, vars: { x, i, p }, pointers: { i, p }, mark: [i, p] },
      `Parent of ${i} is <code>(${i} - 1) &gt;&gt; 1 = ${p}</code>. ${a[p]} ${a[p] <= a[i] ? "≤" : "&gt;"} ${a[i]}.`);
    if (a[p] <= a[i]) break;
    [a[p], a[i]] = [a[i], a[p]];
    i = p;
    snap("Swap up", 8, { level: [...a], showArray: true, vars: { x, i }, pointers: { i }, mark: [i] },
      "Only the values swap; the shape stays. One path changes, the siblings don't.");
  }
  snap("New minimum at the root", 4, { level: [...a], showArray: true, vars: { x, i }, pointers: { i } },
    "<code>i</code> is 0, so the loop ends: at most one swap per level, <code>O(log n)</code>.");
  return { code, steps: toSteps(snaps) };
}

// 2. d4b height-balanced check: height or -1, with the early exit.
function balanced() {
  const level = [1, 2, 3, 4, null, null, null, 5];
  const code = [
    "function height(node) {",
    "  if (node === null) return 0;",
    "  const l = height(node.left);",
    "  if (l === -1) return -1;",
    "  const r = height(node.right);",
    "  if (r === -1) return -1;",
    "  if (Math.abs(l - r) > 1) return -1;",
    "  return 1 + Math.max(l, r);",
    "}",
  ].join("\n");
  const { snaps, snap } = recorder();
  const st = { level, badge: {}, visited: [] };
  snap("Is it height-balanced?", 1, st,
    "<code>height</code> returns a subtree's height, or <code>-1</code> as soon as some subtree is unbalanced. The badge is what each call returned.");
  const height = (node) => {
    if (node === null) return 0;
    snap(`Enter ${node.val}`, 3, { ...st, active: node.key, pointers: { node: node.key } });
    const l = height(node.left);
    if (l === -1) {
      st.badge[node.key] = "-1"; st.visited.push(node.key);
      snap(`${node.val}: left is -1`, 4, { ...st, mark: [node.key], pointers: { node: node.key } },
        "The left subtree is already unbalanced: return <code>-1</code> at once, without looking right.");
      return -1;
    }
    const r = height(node.right);
    if (r === -1) { st.badge[node.key] = "-1"; return -1; }
    if (Math.abs(l - r) > 1) {
      st.badge[node.key] = "-1"; st.visited.push(node.key);
      snap(`${node.val}: ${l} vs ${r}`, 7, { ...st, mark: [node.key], pointers: { node: node.key } },
        `Left height ${l}, right height ${r}: they differ by more than 1, so this subtree is unbalanced.`);
      return -1;
    }
    const h = 1 + Math.max(l, r);
    st.badge[node.key] = String(h); st.visited.push(node.key);
    snap(`${node.val} returns ${h}`, 8, { ...st, mark: [node.key], pointers: { node: node.key } },
      `<code>l = ${l}</code>, <code>r = ${r}</code>: balanced here, height <code>1 + max(l, r) = ${h}</code>.`);
    return h;
  };
  const root = fromLevel(level);
  const res = height(root);
  const skipped = [];
  const walk = (n) => { if (!n) return; if (!(n.key in st.badge)) skipped.push(n.key); walk(n.left); walk(n.right); };
  walk(root);
  snap(`Answer: ${res !== -1}`, 4, { ...st, style: Object.fromEntries(skipped.map((k) => [k, "pruned"])) },
    "The early exit never visited the right subtree (dashed): one unbalanced spot settles the answer.");
  return { code, steps: toSteps(snaps) };
}

// 3. BST insert of 7 into 5, 3, 8, 1, 4 (nodes form with side).
function bstInsert() {
  const code = [
    "insert(key) {",
    "  let cur = this.root;",
    "  while (true) {",
    "    const side = key < cur.key ? \"left\" : \"right\";",
    "    if (cur[side] === null) {",
    "      cur[side] = new Node(key);",
    "      return;",
    "    }",
    "    cur = cur[side];",
    "  }",
    "}",
  ].join("\n");
  const nodes = [];
  const byKey = new Map();
  const add = (key, parent, side) => {
    const n = { key, left: null, right: null };
    byKey.set(key, n);
    nodes.push(parent ? { id: String(key), label: key, parent: String(parent.key), side } : { id: String(key), label: key });
    if (parent) parent[side === "L" ? "left" : "right"] = n;
    return n;
  };
  const root = add(5);
  const insertQuiet = (key) => {
    let cur = root;
    for (;;) {
      const s = key < cur.key ? "left" : "right";
      if (cur[s] === null) { add(key, cur, s === "left" ? "L" : "R"); return; }
      cur = cur[s];
    }
  };
  for (const k of [3, 8, 1, 4]) insertQuiet(k);
  const { snaps, snap } = recorder();
  const key = 7;
  snap("A BST", 1, { nodes, vars: { key } }, "Built by inserting 5, 3, 8, 1, 4. Left subtree smaller, right subtree larger, at every node.");
  let cur = root;
  for (;;) {
    const s = key < cur.key ? "left" : "right";
    snap(`${key} ${s === "left" ? "<" : ">"} ${cur.key}: go ${s}`, 4, { nodes, vars: { key }, pointers: { cur: String(cur.key) }, active: String(cur.key) });
    if (cur[s] === null) {
      add(key, cur, s === "left" ? "L" : "R");
      snap("Attach as a leaf", 6, { nodes, vars: { key }, pointers: { cur: String(cur.key) }, mark: [String(key)] },
        `${cur.key} has no ${s} child, so ${key} goes there. No other node moves.`);
      break;
    }
    cur = cur[s];
  }
  snap("Still a BST", 7, { nodes, vars: { key } }, "Insert costs one root-to-leaf walk: <code>O(h)</code>.");
  return { code, steps: toSteps(snaps) };
}

// 4. Trie of car, cat, do; `end` marks the last node of a word.
function trie() {
  const code = [
    "insert(word) {",
    "  let node = this.root;",
    "  for (const ch of word) {",
    "    if (!node.children.has(ch))",
    "      node.children.set(ch, new TrieNode());",
    "    node = node.children.get(ch);",
    "  }",
    "  node.end = true;",
    "}",
  ].join("\n");
  const nodes = [{ id: "root", label: "" }];
  const style = {};
  const root = { id: "root", children: new Map() };
  const { snaps, snap } = recorder();
  snap("An empty trie", 1, { nodes, style }, "Only the root. Each edge down spells one more letter.");
  for (const word of ["car", "cat", "do"]) {
    let node = root, path = "";
    for (const ch of word) {
      path += ch;
      if (!node.children.has(ch)) {
        const child = { id: path, children: new Map() };
        node.children.set(ch, child);
        nodes.push({ id: path, label: ch, parent: node.id });
        node = child;
        snap(`Add "${ch}"`, 5, { nodes, style, vars: { word }, pointers: { node: path }, mark: [path] });
      } else {
        node = node.children.get(ch);
        snap(`Follow "${ch}"`, 6, { nodes, style, vars: { word }, pointers: { node: path }, active: path },
          `"${path}" is already there: the shared prefix is stored once.`);
      }
    }
    style[node.id] = "end";
    snap(`End of "${word}"`, 8, { nodes, style, vars: { word }, pointers: { node: node.id } },
      "The double ring marks where a word ends.");
  }
  return { code, steps: toSteps(snaps) };
}

// 5. Union-find forest: union(5, 3) by size merges two roots.
function unionFind() {
  const code = [
    "find(x) {",
    "  while (this.parent[x] !== x) x = this.parent[x];",
    "  return x;",
    "}",
    "union(a, b) {",
    "  let ra = this.find(a), rb = this.find(b);",
    "  if (ra === rb) return;",
    "  if (this.size[ra] < this.size[rb]) [ra, rb] = [rb, ra];",
    "  this.parent[rb] = ra;",
    "  this.size[ra] += this.size[rb];",
    "}",
  ].join("\n");
  const parent = [0, 0, 0, 2, 4, 4], size = [4, 1, 1, 1, 2, 1];
  const state = () => ({
    nodes: parent.map((p, i) => (p === i ? { id: String(i), label: i } : { id: String(i), label: i, parent: String(p) })),
    badge: Object.fromEntries(parent.flatMap((p, i) => (p === i ? [[String(i), String(size[i])]] : []))),
  });
  const { snaps, snap } = recorder();
  snap("Two trees, two roots", 5, state(), "Each set is a tree; its root names it. The badge on a root is its set's size.");
  const ptrs = {};
  const find = (x, name) => {
    ptrs[name] = String(x);
    snap(`find(${x})`, 2, { ...state(), pointers: { ...ptrs }, active: String(x) });
    while (parent[x] !== x) {
      x = parent[x];
      ptrs[name] = String(x);
      snap(parent[x] === x ? `${x} is a root` : `Up to ${x}`, parent[x] === x ? 3 : 2, { ...state(), pointers: { ...ptrs }, active: String(x) });
    }
    return x;
  };
  const a = 5, b = 3;
  let ra = find(a, "ra");
  let rb = find(b, "rb");
  snap("Compare sizes", 8, { ...state(), pointers: { ra: String(ra), rb: String(rb) }, mark: [String(ra), String(rb)] },
    `Size ${size[ra]} vs ${size[rb]}: the smaller tree goes under the larger root, so no path gets longer.`);
  if (size[ra] < size[rb]) [ra, rb] = [rb, ra];
  parent[rb] = ra;
  size[ra] += size[rb];
  snap(`${rb} under ${ra}`, 9, { ...state(), pointers: { ra: String(ra), rb: String(rb) }, mark: [String(rb)] },
    `One link changes: <code>parent[${rb}] = ${ra}</code>. The forest has one root now.`);
  snap("One set", 10, state(), `Size ${size[ra]}. Every <code>find</code> now ends at ${ra}.`);
  return { code, steps: toSteps(snaps) };
}

// 6. fib(4) with a memo: call tree; a memo hit is pruned, the calls it saves are ghosts.
function fibMemo() {
  const code = [
    "function fib(n, memo = new Map()) {",
    "  if (n < 2) return n;",
    "  if (memo.has(n)) return memo.get(n);",
    "  const v = fib(n - 1, memo) + fib(n - 2, memo);",
    "  memo.set(n, v);",
    "  return v;",
    "}",
  ].join("\n");
  const nodes = [], badge = {}, style = {}, stack = [], memoList = [];
  const memo = new Map();
  const { snaps, snap } = recorder();
  const st = (extra) => ({ nodes, badge, style, lists: { stack: [...stack], memo: [...memoList] }, ...extra });
  let ids = 0;
  // The calls fib(n) would make without the memo: drawn as ghosts under a memo hit.
  const ghosts = (n, parent) => {
    if (n < 2) return;
    for (const m of [n - 1, n - 2]) {
      const id = "g" + ids++;
      nodes.push({ id, label: m, parent });
      style[id] = "ghost";
      ghosts(m, id);
    }
  };
  const fib = (n, parent) => {
    const id = "c" + ids++;
    nodes.push(parent ? { id, label: n, parent } : { id, label: n });
    stack.push(`fib(${n})`);
    if (n < 2) {
      badge[id] = String(n);
      snap(`fib(${n}) = ${n}`, 2, st({ mark: [id] }), "Base case: returns at once.");
      stack.pop();
      return n;
    }
    if (memo.has(n)) {
      badge[id] = String(memo.get(n));
      style[id] = "pruned";
      ghosts(n, id);
      snap(`fib(${n}) from memo`, 3, st({ mark: [id] }),
        `Memo hit: <code>fib(${n})</code> returns ${memo.get(n)} without recursing. The faded calls below it never run.`);
      stack.pop();
      return memo.get(n);
    }
    snap(`Call fib(${n})`, 4, st({ active: id }));
    const v = fib(n - 1, id) + fib(n - 2, id);
    memo.set(n, v);
    memoList.push(`${n}→${v}`);
    stack.pop();
    badge[id] = String(v);
    snap(`fib(${n}) = ${v}`, 6, st({ mark: [id] }), `Stored in the memo, then returned.`);
    return v;
  };
  fib(4, null);
  return { code, steps: toSteps(snaps) };
}

export const TRACES = {
  "02 heap push": heapPush(),
  "03 height-balanced": balanced(),
  "04 BST insert": bstInsert(),
  "05 trie": trie(),
  "06 union-find": unionFind(),
  "07 fib memo": fibMemo(),
};

// One step per line, so the pasted fence stays readable.
export function fence(spec) {
  const steps = spec.steps.map((s) => "    " + JSON.stringify(s)).join(",\n");
  return "```json\n{ \"code\": " + JSON.stringify(spec.code) + ",\n  \"steps\": [\n" + steps + "\n  ] }\n```";
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const [name, spec] of Object.entries(TRACES)) console.log(`// #${name} (${spec.steps.length} steps)\n${fence(spec)}\n`);
}
