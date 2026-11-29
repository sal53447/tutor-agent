---
id: fx2
title: Tree stepper fixture
goals: [watch a heap sift up, check balance with heights, see a BST, a trie, a union-find forest and a memo call tree]
---

::: concept #01
## Trees in the stepper
Fixture for `kind=tree`. Every stepper below is the output of `tests/fixtures/traces/tree.mjs`, which runs the algorithm and prints the steps.
:::

::: stepper #02 kind=tree title="Heap push: sift up"
Push 2 into the min-heap `[3, 5, 4, 9, 8, 7]` and watch it climb. The strip under the tree is the backing array.
```json
{ "code": "push(x) {\n  this.a.push(x);\n  let i = this.a.length - 1;\n  while (i > 0) {\n    const p = (i - 1) >> 1;\n    if (this.a[p] <= this.a[i]) break;\n    [this.a[p], this.a[i]] = [this.a[i], this.a[p]];\n    i = p;\n  }\n}",
  "steps": [
    {"label":"A valid min-heap","line":1,"note":"Every parent is ≤ its children. The tree is a picture of the array: the children of <code>i</code> sit at <code>2i+1</code> and <code>2i+2</code>.","state":{"level":[3,5,4,9,8,7],"showArray":true,"vars":{"x":2}}},
    {"label":"Append at the end","line":3,"note":"The new value takes the first free slot, index 6. The shape stays complete.","state":{"level":[3,5,4,9,8,7,2],"vars":{"i":6},"pointers":{"i":6},"mark":[6]}},
    {"label":"Compare with parent","line":6,"note":"Parent of 6 is <code>(6 - 1) &gt;&gt; 1 = 2</code>. 4 &gt; 2.","state":{"vars":{"p":2},"pointers":{"p":2},"mark":[6,2]}},
    {"label":"Swap up","line":8,"note":"Only the values swap; the shape stays. One path changes, the siblings don't.","state":{"level":[3,5,2,9,8,7,4],"vars":{"p":null,"i":2},"pointers":{"p":null,"i":2},"mark":[2]}},
    {"label":"Compare with parent","line":6,"note":"Parent of 2 is <code>(2 - 1) &gt;&gt; 1 = 0</code>. 3 &gt; 2.","state":{"vars":{"p":0},"pointers":{"p":0},"mark":[2,0]}},
    {"label":"Swap up","line":8,"note":"Only the values swap; the shape stays. One path changes, the siblings don't.","state":{"level":[2,5,3,9,8,7,4],"vars":{"p":null,"i":0},"pointers":{"p":null,"i":0},"mark":[0]}},
    {"label":"New minimum at the root","line":4,"note":"<code>i</code> is 0, so the loop ends: at most one swap per level, <code>O(log n)</code>.","state":{}}
  ] }
```
:::

::: stepper #03 kind=tree title="Height-balanced check"
`[1, 2, 3, 4, null, null, null, 5]` in level order. Each call's return value appears as a badge.
```json
{ "code": "function height(node) {\n  if (node === null) return 0;\n  const l = height(node.left);\n  if (l === -1) return -1;\n  const r = height(node.right);\n  if (r === -1) return -1;\n  if (Math.abs(l - r) > 1) return -1;\n  return 1 + Math.max(l, r);\n}",
  "steps": [
    {"label":"Is it height-balanced?","line":1,"note":"<code>height</code> returns a subtree's height, or <code>-1</code> as soon as some subtree is unbalanced. The badge is what each call returned.","state":{"level":[1,2,3,4,null,null,null,5],"badge":{},"visited":[]}},
    {"label":"Enter 1","line":3,"state":{"pointers":{"node":"0"},"active":"0"}},
    {"label":"Enter 2","line":3,"state":{"pointers":{"node":"1"},"active":"1"}},
    {"label":"Enter 4","line":3,"state":{"pointers":{"node":"3"},"active":"3"}},
    {"label":"Enter 5","line":3,"state":{"pointers":{"node":"7"},"active":"7"}},
    {"label":"5 returns 1","line":8,"note":"<code>l = 0</code>, <code>r = 0</code>: balanced here, height <code>1 + max(l, r) = 1</code>.","state":{"badge":{"7":"1"},"visited":["7"],"mark":["7"]}},
    {"label":"4 returns 2","line":8,"note":"<code>l = 1</code>, <code>r = 0</code>: balanced here, height <code>1 + max(l, r) = 2</code>.","state":{"badge":{"3":"2"},"visited":["7","3"],"pointers":{"node":"3"},"mark":["3"]}},
    {"label":"2: 2 vs 0","line":7,"note":"Left height 2, right height 0: they differ by more than 1, so this subtree is unbalanced.","state":{"badge":{"1":"-1"},"visited":["7","3","1"],"pointers":{"node":"1"},"mark":["1"]}},
    {"label":"1: left is -1","line":4,"note":"The left subtree is already unbalanced: return <code>-1</code> at once, without looking right.","state":{"badge":{"0":"-1"},"visited":["7","3","1","0"],"pointers":{"node":"0"},"mark":["0"]}},
    {"label":"Answer: false","line":4,"note":"The early exit never visited the right subtree (dashed): one unbalanced spot settles the answer.","state":{"pointers":null,"style":{"2":"pruned"}}}
  ] }
```
:::

::: stepper #04 kind=tree title="BST insert"
Insert 7 into the BST built from 5, 3, 8, 1, 4.
```json
{ "code": "insert(key) {\n  let cur = this.root;\n  while (true) {\n    const side = key < cur.key ? \"left\" : \"right\";\n    if (cur[side] === null) {\n      cur[side] = new Node(key);\n      return;\n    }\n    cur = cur[side];\n  }\n}",
  "steps": [
    {"label":"A BST","line":1,"note":"Built by inserting 5, 3, 8, 1, 4. Left subtree smaller, right subtree larger, at every node.","state":{"nodes":[{"id":"5","label":5},{"id":"3","label":3,"parent":"5","side":"L"},{"id":"8","label":8,"parent":"5","side":"R"},{"id":"1","label":1,"parent":"3","side":"L"},{"id":"4","label":4,"parent":"3","side":"R"}],"vars":{"key":7}}},
    {"label":"7 > 5: go right","line":4,"state":{"pointers":{"cur":"5"},"active":"5"}},
    {"label":"7 < 8: go left","line":4,"state":{"pointers":{"cur":"8"},"active":"8"}},
    {"label":"Attach as a leaf","line":6,"note":"8 has no left child, so 7 goes there. No other node moves.","state":{"nodes":[{"id":"5","label":5},{"id":"3","label":3,"parent":"5","side":"L"},{"id":"8","label":8,"parent":"5","side":"R"},{"id":"1","label":1,"parent":"3","side":"L"},{"id":"4","label":4,"parent":"3","side":"R"},{"id":"7","label":7,"parent":"8","side":"L"}],"mark":["7"]}},
    {"label":"Still a BST","line":7,"note":"Insert costs one root-to-leaf walk: <code>O(h)</code>.","state":{"pointers":null}}
  ] }
```
:::

::: stepper #05 kind=tree title="Trie insert"
Insert `car`, `cat` and `do` into an empty trie.
```json
{ "code": "insert(word) {\n  let node = this.root;\n  for (const ch of word) {\n    if (!node.children.has(ch))\n      node.children.set(ch, new TrieNode());\n    node = node.children.get(ch);\n  }\n  node.end = true;\n}",
  "steps": [
    {"label":"An empty trie","line":1,"note":"Only the root. Each edge down spells one more letter.","state":{"nodes":[{"id":"root","label":""}],"style":{}}},
    {"label":"Add \"c\"","line":5,"state":{"nodes":[{"id":"root","label":""},{"id":"c","label":"c","parent":"root"}],"vars":{"word":"car"},"pointers":{"node":"c"},"mark":["c"]}},
    {"label":"Add \"a\"","line":5,"state":{"nodes":[{"id":"root","label":""},{"id":"c","label":"c","parent":"root"},{"id":"ca","label":"a","parent":"c"}],"pointers":{"node":"ca"},"mark":["ca"]}},
    {"label":"Add \"r\"","line":5,"state":{"nodes":[{"id":"root","label":""},{"id":"c","label":"c","parent":"root"},{"id":"ca","label":"a","parent":"c"},{"id":"car","label":"r","parent":"ca"}],"pointers":{"node":"car"},"mark":["car"]}},
    {"label":"End of \"car\"","line":8,"note":"The double ring marks where a word ends.","state":{"style":{"car":"end"}}},
    {"label":"Follow \"c\"","line":6,"note":"\"c\" is already there: the shared prefix is stored once.","state":{"vars":{"word":"cat"},"pointers":{"node":"c"},"active":"c"}},
    {"label":"Follow \"a\"","line":6,"note":"\"ca\" is already there: the shared prefix is stored once.","state":{"pointers":{"node":"ca"},"active":"ca"}},
    {"label":"Add \"t\"","line":5,"state":{"nodes":[{"id":"root","label":""},{"id":"c","label":"c","parent":"root"},{"id":"ca","label":"a","parent":"c"},{"id":"car","label":"r","parent":"ca"},{"id":"cat","label":"t","parent":"ca"}],"pointers":{"node":"cat"},"mark":["cat"]}},
    {"label":"End of \"cat\"","line":8,"note":"The double ring marks where a word ends.","state":{"style":{"cat":"end"}}},
    {"label":"Add \"d\"","line":5,"state":{"nodes":[{"id":"root","label":""},{"id":"c","label":"c","parent":"root"},{"id":"ca","label":"a","parent":"c"},{"id":"car","label":"r","parent":"ca"},{"id":"cat","label":"t","parent":"ca"},{"id":"d","label":"d","parent":"root"}],"vars":{"word":"do"},"pointers":{"node":"d"},"mark":["d"]}},
    {"label":"Add \"o\"","line":5,"state":{"nodes":[{"id":"root","label":""},{"id":"c","label":"c","parent":"root"},{"id":"ca","label":"a","parent":"c"},{"id":"car","label":"r","parent":"ca"},{"id":"cat","label":"t","parent":"ca"},{"id":"d","label":"d","parent":"root"},{"id":"do","label":"o","parent":"d"}],"pointers":{"node":"do"},"mark":["do"]}},
    {"label":"End of \"do\"","line":8,"note":"The double ring marks where a word ends.","state":{"style":{"do":"end"}}}
  ] }
```
:::

::: stepper #06 kind=tree title="Union-find: union by size"
Two sets as a forest, then `union(5, 3)`.
```json
{ "code": "find(x) {\n  while (this.parent[x] !== x) x = this.parent[x];\n  return x;\n}\nunion(a, b) {\n  let ra = this.find(a), rb = this.find(b);\n  if (ra === rb) return;\n  if (this.size[ra] < this.size[rb]) [ra, rb] = [rb, ra];\n  this.parent[rb] = ra;\n  this.size[ra] += this.size[rb];\n}",
  "steps": [
    {"label":"Two trees, two roots","line":5,"note":"Each set is a tree; its root names it. The badge on a root is its set's size.","state":{"nodes":[{"id":"0","label":0},{"id":"1","label":1,"parent":"0"},{"id":"2","label":2,"parent":"0"},{"id":"3","label":3,"parent":"2"},{"id":"4","label":4},{"id":"5","label":5,"parent":"4"}],"badge":{"0":"4","4":"2"}}},
    {"label":"find(5)","line":2,"state":{"pointers":{"ra":"5"},"active":"5"}},
    {"label":"4 is a root","line":3,"state":{"pointers":{"ra":"4"},"active":"4"}},
    {"label":"find(3)","line":2,"state":{"pointers":{"rb":"3"},"active":"3"}},
    {"label":"Up to 2","line":2,"state":{"pointers":{"rb":"2"},"active":"2"}},
    {"label":"0 is a root","line":3,"state":{"pointers":{"rb":"0"},"active":"0"}},
    {"label":"Compare sizes","line":8,"note":"Size 2 vs 4: the smaller tree goes under the larger root, so no path gets longer.","state":{"mark":["4","0"]}},
    {"label":"4 under 0","line":9,"note":"One link changes: <code>parent[4] = 0</code>. The forest has one root now.","state":{"nodes":[{"id":"0","label":0},{"id":"1","label":1,"parent":"0"},{"id":"2","label":2,"parent":"0"},{"id":"3","label":3,"parent":"2"},{"id":"4","label":4,"parent":"0"},{"id":"5","label":5,"parent":"4"}],"badge":{"0":"6","4":null},"pointers":{"ra":"0","rb":"4"},"mark":["4"]}},
    {"label":"One set","line":10,"note":"Size 6. Every <code>find</code> now ends at 0.","state":{"pointers":null}}
  ] }
```
:::

::: stepper #07 kind=tree title="fib(4) with a memo"
Each node is one call `fib(n)`; the badge is what it returned. The side panel shows the call stack and the memo.
```json
{ "code": "function fib(n, memo = new Map()) {\n  if (n < 2) return n;\n  if (memo.has(n)) return memo.get(n);\n  const v = fib(n - 1, memo) + fib(n - 2, memo);\n  memo.set(n, v);\n  return v;\n}",
  "steps": [
    {"label":"Call fib(4)","line":4,"state":{"nodes":[{"id":"c0","label":4}],"badge":{},"style":{},"lists":{"stack":["fib(4)"],"memo":[]},"active":"c0"}},
    {"label":"Call fib(3)","line":4,"state":{"nodes":[{"id":"c0","label":4},{"id":"c1","label":3,"parent":"c0"}],"lists":{"stack":["fib(4)","fib(3)"]},"active":"c1"}},
    {"label":"Call fib(2)","line":4,"state":{"nodes":[{"id":"c0","label":4},{"id":"c1","label":3,"parent":"c0"},{"id":"c2","label":2,"parent":"c1"}],"lists":{"stack":["fib(4)","fib(3)","fib(2)"]},"active":"c2"}},
    {"label":"fib(1) = 1","line":2,"note":"Base case: returns at once.","state":{"nodes":[{"id":"c0","label":4},{"id":"c1","label":3,"parent":"c0"},{"id":"c2","label":2,"parent":"c1"},{"id":"c3","label":1,"parent":"c2"}],"badge":{"c3":"1"},"lists":{"stack":["fib(4)","fib(3)","fib(2)","fib(1)"]},"mark":["c3"]}},
    {"label":"fib(0) = 0","line":2,"note":"Base case: returns at once.","state":{"nodes":[{"id":"c0","label":4},{"id":"c1","label":3,"parent":"c0"},{"id":"c2","label":2,"parent":"c1"},{"id":"c3","label":1,"parent":"c2"},{"id":"c4","label":0,"parent":"c2"}],"badge":{"c4":"0"},"lists":{"stack":["fib(4)","fib(3)","fib(2)","fib(0)"]},"mark":["c4"]}},
    {"label":"fib(2) = 1","line":6,"note":"Stored in the memo, then returned.","state":{"badge":{"c2":"1"},"lists":{"stack":["fib(4)","fib(3)"],"memo":["2→1"]},"mark":["c2"]}},
    {"label":"fib(1) = 1","line":2,"note":"Base case: returns at once.","state":{"nodes":[{"id":"c0","label":4},{"id":"c1","label":3,"parent":"c0"},{"id":"c2","label":2,"parent":"c1"},{"id":"c3","label":1,"parent":"c2"},{"id":"c4","label":0,"parent":"c2"},{"id":"c5","label":1,"parent":"c1"}],"badge":{"c5":"1"},"lists":{"stack":["fib(4)","fib(3)","fib(1)"]},"mark":["c5"]}},
    {"label":"fib(3) = 2","line":6,"note":"Stored in the memo, then returned.","state":{"badge":{"c1":"2"},"lists":{"stack":["fib(4)"],"memo":["2→1","3→2"]},"mark":["c1"]}},
    {"label":"fib(2) from memo","line":3,"note":"Memo hit: <code>fib(2)</code> returns 1 without recursing. The faded calls below it never run.","state":{"nodes":[{"id":"c0","label":4},{"id":"c1","label":3,"parent":"c0"},{"id":"c2","label":2,"parent":"c1"},{"id":"c3","label":1,"parent":"c2"},{"id":"c4","label":0,"parent":"c2"},{"id":"c5","label":1,"parent":"c1"},{"id":"c6","label":2,"parent":"c0"},{"id":"g7","label":1,"parent":"c6"},{"id":"g8","label":0,"parent":"c6"}],"badge":{"c6":"1"},"style":{"c6":"pruned","g7":"ghost","g8":"ghost"},"lists":{"stack":["fib(4)","fib(2)"]},"mark":["c6"]}},
    {"label":"fib(4) = 3","line":6,"note":"Stored in the memo, then returned.","state":{"badge":{"c0":"3"},"lists":{"stack":[],"memo":["2→1","3→2","4→3"]},"mark":["c0"]}}
  ] }
```
:::
