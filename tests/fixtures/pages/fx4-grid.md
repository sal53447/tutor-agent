---
id: fx4
title: Grid stepper fixture
goals: [fill an LCS table and trace the answer back, watch rotting oranges spread by BFS waves, see N-queens back up from a dead end]
---

::: concept #01
## Grids in the stepper
Fixture for `kind=grid`. Every stepper below is the output of `tests/fixtures/traces/grid.mjs`, which runs the algorithm and prints the steps.
:::

::: stepper #02 kind=grid title="Longest common subsequence"
The table <code>dp[i][j]</code> holds the LCS length of the first <code>i</code> letters of ABCB and the first <code>j</code> of BDCB. Arrows show which cells a value comes from; the line at the end is the traceback.
```json
{ "code": "function lcs(s, t) {\n  const m = s.length, n = t.length;\n  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));\n  for (let i = 1; i <= m; i++)\n    for (let j = 1; j <= n; j++)\n      dp[i][j] = s[i - 1] === t[j - 1]\n        ? dp[i - 1][j - 1] + 1\n        : Math.max(dp[i - 1][j], dp[i][j - 1]);\n  let r = m, c = n, out = \"\";\n  while (r > 0 && c > 0) {\n    if (s[r - 1] === t[c - 1]) { out = s[r - 1] + out; r--; c--; }\n    else if (dp[r - 1][c] >= dp[r][c - 1]) r--;\n    else c--;\n  }\n  return out;\n}",
  "steps": [
    {"label":"Empty prefixes","line":3,"note":"Row and column ε are 0: an empty string has no common subsequence with anything.","state":{"cells":[[0,0,0,0,0],[0,"","","",""],[0,"","","",""],[0,"","","",""],[0,"","","",""]],"rowHeads":["ε","A","B","C","B"],"colHeads":["ε","B","D","C","B"]}},
    {"label":"dp[1][1]: A ≠ B","line":8,"note":"No match: take the larger of above (0) and left (0), so 0.","state":{"cells":[[0,0,0,0,0],[0,0,"","",""],[0,"","","",""],[0,"","","",""],[0,"","","",""]],"rowPtr":{"i":1},"colPtr":{"j":1},"vars":{"s[i-1]":"A","t[j-1]":"B"},"active":[1,1],"deps":[[0,1],[1,0]]}},
    {"label":"dp[1][2]: A ≠ D","line":8,"note":"No match: take the larger of above (0) and left (0), so 0.","state":{"cells":[[0,0,0,0,0],[0,0,0,"",""],[0,"","","",""],[0,"","","",""],[0,"","","",""]],"colPtr":{"j":2},"vars":{"t[j-1]":"D"},"active":[1,2],"deps":[[0,2],[1,1]]}},
    {"label":"Rest of row 1","line":5,"note":"Same rule cell by cell, now a row per step. A matches nothing here: each cell copies its larger neighbour.","state":{"vars":null,"cells":[[0,0,0,0,0],[0,0,0,0,0],[0,"","","",""],[0,"","","",""],[0,"","","",""]],"colPtr":{"j":4}}},
    {"label":"dp[2][1]: B = B","line":7,"note":"The characters match, so extend the diagonal: dp[1][0] + 1 = 1.","state":{"cells":[[0,0,0,0,0],[0,0,0,0,0],[0,1,"","",""],[0,"","","",""],[0,"","","",""]],"rowPtr":{"i":2},"colPtr":{"j":1},"vars":{"s[i-1]":"B","t[j-1]":"B"},"active":[2,1],"deps":[[1,0]]}},
    {"label":"Rest of row 2","line":5,"note":"Same rule cell by cell, now a row per step. B matches at dp[2][4]: diagonal + 1.","state":{"vars":null,"cells":[[0,0,0,0,0],[0,0,0,0,0],[0,1,1,1,1],[0,"","","",""],[0,"","","",""]],"colPtr":{"j":4}}},
    {"label":"Row 3 (C)","line":5,"note":"Same rule cell by cell, now a row per step. C matches at dp[3][3]: diagonal + 1.","state":{"cells":[[0,0,0,0,0],[0,0,0,0,0],[0,1,1,1,1],[0,1,1,2,2],[0,"","","",""]],"rowPtr":{"i":3}}},
    {"label":"Row 4 (B)","line":5,"note":"Same rule cell by cell, now a row per step. B matches at dp[4][1], dp[4][4]: diagonal + 1.","state":{"cells":[[0,0,0,0,0],[0,0,0,0,0],[0,1,1,1,1],[0,1,1,2,2],[0,1,1,2,3]],"rowPtr":{"i":4}}},
    {"label":"Trace back to (2,2)","line":12,"note":"Start at dp[4][4] = 3. Each match is a diagonal step and adds its letter. At (2,2) B ≠ D: move to the neighbour the value came from, left (1).","state":{"rowPtr":{"i":2},"colPtr":{"j":2},"path":[[4,4],[3,3],[2,2]],"vars":{"out":"CB"},"active":[2,2]}},
    {"label":"LCS = \"BCB\"","line":15,"note":"The path reaches column ε. The diagonal steps spell \"BCB\", length 3, the value in the corner.","state":{"rowPtr":{"i":1},"colPtr":{"j":0},"path":[[4,4],[3,3],[2,2],[2,1],[1,0]],"vars":{"out":"BCB"}}}
  ] }
```
:::

::: stepper #03 kind=grid title="Rotting oranges by wave"
Each minute every rotten orange spoils its fresh neighbours. A cell shows the minute its orange rotted, f is still fresh, and dashed cells are empty.
```json
{ "code": "function orangesRotting(grid) {\n  const R = grid.length, C = grid[0].length;\n  let queue = [], fresh = 0;\n  for (let r = 0; r < R; r++)\n    for (let c = 0; c < C; c++) {\n      if (grid[r][c] === 2) queue.push([r, c]);\n      if (grid[r][c] === 1) fresh++;\n    }\n  let minutes = 0;\n  while (queue.length && fresh) {\n    const next = [];\n    for (const [r, c] of queue)\n      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {\n        const a = r + dr, b = c + dc;\n        if (grid[a]?.[b] !== 1) continue;\n        grid[a][b] = 2; fresh--;\n        next.push([a, b]);\n      }\n    queue = next; minutes++;\n  }\n  return fresh ? -1 : minutes;\n}",
  "steps": [
    {"label":"Minute 0","line":9,"note":"Every rotten orange goes in the queue at once: a multi-source BFS. 6 oranges are fresh (f); dashed cells are empty.","state":{"cells":[[0,"f","f"],["f","f",""],["","f","f"]],"style":{"1,2":"ghost","2,0":"ghost"},"visited":[[0,0]],"lists":{"queue":["0,0"]},"vars":{"minutes":0,"fresh":6}}},
    {"label":"Minute 1","line":19,"note":"The whole queue is one wave: (1,0) and (0,1) rot at minute 1. 4 fresh left.","state":{"cells":[[0,1,"f"],[1,"f",""],["","f","f"]],"visited":[[0,0],[1,0],[0,1]],"lists":{"queue":["1,0","0,1"]},"vars":{"minutes":1,"fresh":4}}},
    {"label":"Minute 2","line":19,"note":"The whole queue is one wave: (1,1) and (0,2) rot at minute 2. 2 fresh left.","state":{"cells":[[0,1,2],[1,2,""],["","f","f"]],"visited":[[0,0],[1,0],[0,1],[1,1],[0,2]],"lists":{"queue":["1,1","0,2"]},"vars":{"minutes":2,"fresh":2}}},
    {"label":"Minute 3","line":19,"note":"The whole queue is one wave: (2,1) rots at minute 3. 1 fresh left.","state":{"cells":[[0,1,2],[1,2,""],["",3,"f"]],"visited":[[0,0],[1,0],[0,1],[1,1],[0,2],[2,1]],"lists":{"queue":["2,1"]},"vars":{"minutes":3,"fresh":1}}},
    {"label":"Minute 4","line":19,"note":"The whole queue is one wave: (2,2) rots at minute 4. No fresh orange is left, so the answer is 4.","state":{"cells":[[0,1,2],[1,2,""],["",3,4]],"visited":[[0,0],[1,0],[0,1],[1,1],[0,2],[2,1],[2,2]],"lists":{"queue":["2,2"]},"vars":{"minutes":4,"fresh":0}}}
  ] }
```
:::

::: stepper #04 kind=grid title="N-queens, n = 4"
Place a queen per row so that none attack each other. Hatched cells are attacked; a dashed queen was taken back.
```json
{ "code": "function solve(n) {\n  const cols = [];\n  const safe = (r, c) => cols.every((q, i) => q !== c && Math.abs(q - c) !== r - i);\n  function place(r) {\n    if (r === n) return true;\n    for (let c = 0; c < n; c++) {\n      if (!safe(r, c)) continue;\n      cols.push(c);\n      if (place(r + 1)) return true;\n      cols.pop();\n    }\n    return false;\n  }\n  return place(0) ? cols : null;\n}",
  "steps": [
    {"label":"Empty board","line":2,"note":"Place one queen per row, left to right, and back up when a row has no safe cell.","state":{"cells":[["","","",""],["","","",""],["","","",""],["","","",""]],"style":{},"rowPtr":{"r":0},"lists":{"cols":[]}}},
    {"label":"Queen at (0,0)","line":8,"note":"The hatched cells below are attacked by some queen; row 1 can only use the rest.","state":{"cells":[["Q","","",""],["","","",""],["","","",""],["","","",""]],"lists":{"cols":[0]},"mark":[[1,0],[1,1],[2,0],[2,2],[3,0],[3,3]],"active":[0,0]}},
    {"label":"Queen at (1,2)","line":8,"note":"The hatched cells below are attacked by some queen; row 2 can only use the rest.","state":{"cells":[["Q","","",""],["","","Q",""],["","","",""],["","","",""]],"rowPtr":{"r":1},"lists":{"cols":[0,2]},"mark":[[2,0],[2,1],[2,2],[2,3],[3,0],[3,2],[3,3]],"active":[1,2]}},
    {"label":"Row 2: no safe cell","line":12,"note":"Every cell in row 2 is attacked, so <code>place(2)</code> returns false and the queen above is taken back.","state":{"rowPtr":{"r":2},"mark":[[2,0],[2,1],[2,2],[2,3]]}},
    {"label":"Queen at (1,3)","line":8,"note":"Backtracked: took back (1,2); the dashed queen at (1,2) led nowhere. The hatched cells below are attacked by some queen; row 2 can only use the rest.","state":{"cells":[["Q","","",""],["","","Q","Q"],["","","",""],["","","",""]],"style":{"1,2":"pruned"},"rowPtr":{"r":1},"lists":{"cols":[0,3]},"mark":[[2,0],[2,2],[2,3],[3,0],[3,1],[3,3]],"active":[1,3]}},
    {"label":"Queen at (2,1)","line":8,"note":"The hatched cells below are attacked by some queen; row 3 can only use the rest.","state":{"cells":[["Q","","",""],["","","Q","Q"],["","Q","",""],["","","",""]],"rowPtr":{"r":2},"lists":{"cols":[0,3,1]},"mark":[[3,0],[3,1],[3,2],[3,3]],"active":[2,1]}},
    {"label":"Row 3: no safe cell","line":12,"note":"Every cell in row 3 is attacked, so <code>place(3)</code> returns false and the queen above is taken back.","state":{"rowPtr":{"r":3},"mark":[[3,0],[3,1],[3,2],[3,3]]}},
    {"label":"Queen at (0,1)","line":8,"note":"Backtracked: took back (2,1), (1,3), (0,0); the dashed queen at (0,0) led nowhere. The hatched cells below are attacked by some queen; row 1 can only use the rest.","state":{"cells":[["Q","Q","",""],["","","",""],["","","",""],["","","",""]],"style":{"1,2":null,"0,0":"pruned"},"rowPtr":{"r":0},"lists":{"cols":[1]},"mark":[[1,0],[1,1],[1,2],[2,1],[2,3],[3,1]],"active":[0,1]}},
    {"label":"Queen at (1,3)","line":8,"note":"The hatched cells below are attacked by some queen; row 2 can only use the rest.","state":{"cells":[["Q","Q","",""],["","","","Q"],["","","",""],["","","",""]],"rowPtr":{"r":1},"lists":{"cols":[1,3]},"mark":[[2,1],[2,2],[2,3],[3,1],[3,3]],"active":[1,3]}},
    {"label":"Queen at (2,0)","line":8,"note":"The hatched cells below are attacked by some queen; row 3 can only use the rest.","state":{"cells":[["Q","Q","",""],["","","","Q"],["Q","","",""],["","","",""]],"rowPtr":{"r":2},"lists":{"cols":[1,3,0]},"mark":[[3,0],[3,1],[3,3]],"active":[2,0]}},
    {"label":"Queen at (3,2)","line":8,"note":"Every row has a queen: a solution.","state":{"cells":[["Q","Q","",""],["","","","Q"],["Q","","",""],["","","Q",""]],"rowPtr":{"r":3},"lists":{"cols":[1,3,0,2]},"active":[3,2]}}
  ] }
```
:::
