// Trace generator for tests/fixtures/pages/fx4-grid.md: each algorithm below runs for real and
// records full states; `toSteps` turns them into carry-over steps. Run: node tests/fixtures/traces/grid.mjs
// and paste each printed ```json fence into the matching stepper of fx4-grid.md.
import { toSteps, recorder, fence } from "./steps.mjs";

const copy = (g) => g.map((row) => [...row]);

// 1. LCS table of "ABCB" vs "BDCB": the first cells one at a time (with their deps), then a row per step,
//    then the traceback path from the bottom-right corner.
function lcs() {
  const code = [
    "function lcs(s, t) {",
    "  const m = s.length, n = t.length;",
    "  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));",
    "  for (let i = 1; i <= m; i++)",
    "    for (let j = 1; j <= n; j++)",
    "      dp[i][j] = s[i - 1] === t[j - 1]",
    "        ? dp[i - 1][j - 1] + 1",
    "        : Math.max(dp[i - 1][j], dp[i][j - 1]);",
    "  let r = m, c = n, out = \"\";",
    "  while (r > 0 && c > 0) {",
    "    if (s[r - 1] === t[c - 1]) { out = s[r - 1] + out; r--; c--; }",
    "    else if (dp[r - 1][c] >= dp[r][c - 1]) r--;",
    "    else c--;",
    "  }",
    "  return out;",
    "}",
  ].join("\n");
  const s = "ABCB", t = "BDCB", m = s.length, n = t.length;
  const { snaps, snap } = recorder();
  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  const shown = dp.map((row, i) => row.map((v, j) => (i === 0 || j === 0 ? 0 : "")));
  const heads = { rowHeads: ["ε", ...s], colHeads: ["ε", ...t] };
  let ptr = {};
  const st = (extra = {}) => ({ cells: copy(shown), ...heads, ...ptr, ...extra });
  snap("Empty prefixes", 3, st(), "Row and column ε are 0: an empty string has no common subsequence with anything.");
  const single = (i, j) => (i === 1 && j <= 2) || (i === 2 && j === 1);
  for (let i = 1; i <= m; i++) {
    let pending = [];
    for (let j = 1; j <= n; j++) {
      const match = s[i - 1] === t[j - 1];
      dp[i][j] = match ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
      if (single(i, j)) {
        shown[i][j] = dp[i][j];
        ptr = { rowPtr: { i }, colPtr: { j } };
        const deps = match ? [[i - 1, j - 1]] : [[i - 1, j], [i, j - 1]];
        snap(`dp[${i}][${j}]: ${s[i - 1]} ${match ? "=" : "≠"} ${t[j - 1]}`, match ? 7 : 8,
          st({ active: [i, j], deps, vars: { "s[i-1]": s[i - 1], "t[j-1]": t[j - 1] } }),
          match
            ? `The characters match, so extend the diagonal: dp[${i - 1}][${j - 1}] + 1 = ${dp[i][j]}.`
            : `No match: take the larger of above (${dp[i - 1][j]}) and left (${dp[i][j - 1]}), so ${dp[i][j]}.`);
      } else pending.push(j);
    }
    if (pending.length) {
      for (const j of pending) shown[i][j] = dp[i][j];
      ptr = { rowPtr: { i }, colPtr: { j: n } };
      const matches = pending.filter((j) => s[i - 1] === t[j - 1]).map((j) => `dp[${i}][${j}]`);
      snap(pending.length === n ? `Row ${i} (${s[i - 1]})` : `Rest of row ${i}`, 5, st(),
        `Same rule cell by cell, now a row per step.` + (matches.length ? ` ${s[i - 1]} matches at ${matches.join(", ")}: diagonal + 1.` : ` ${s[i - 1]} matches nothing here: each cell copies its larger neighbour.`));
    }
  }
  let r = m, c = n, out = "";
  const path = [];
  while (r > 0 && c > 0) {
    path.push([r, c]);
    if (s[r - 1] === t[c - 1]) { out = s[r - 1] + out; r--; c--; }
    else {
      ptr = { rowPtr: { i: r }, colPtr: { j: c } };
      const up = dp[r - 1][c], left = dp[r][c - 1];
      snap(`Trace back to (${r},${c})`, 12, st({ path: [...path], active: [r, c], vars: { out } }),
        `Start at dp[${m}][${n}] = ${dp[m][n]}. Each match is a diagonal step and adds its letter. At (${r},${c}) ${s[r - 1]} ≠ ${t[c - 1]}: move to the neighbour the value came from, ${up >= left ? `above (${up})` : `left (${left})`}.`);
      if (up >= left) r--; else c--;
    }
  }
  path.push([r, c]);
  ptr = { rowPtr: { i: r }, colPtr: { j: c } };
  snap(`LCS = "${out}"`, 15, st({ path: [...path], vars: { out } }),
    `The path reaches column ε. The diagonal steps spell "${out}", length ${dp[m][n]}, the value in the corner.`);
  return { code, steps: toSteps(snaps) };
}

// 2. Rotting oranges: multi-source BFS, one wave per minute. Cells hold the minute an orange rotted, f = fresh.
function oranges() {
  const code = [
    "function orangesRotting(grid) {",
    "  const R = grid.length, C = grid[0].length;",
    "  let queue = [], fresh = 0;",
    "  for (let r = 0; r < R; r++)",
    "    for (let c = 0; c < C; c++) {",
    "      if (grid[r][c] === 2) queue.push([r, c]);",
    "      if (grid[r][c] === 1) fresh++;",
    "    }",
    "  let minutes = 0;",
    "  while (queue.length && fresh) {",
    "    const next = [];",
    "    for (const [r, c] of queue)",
    "      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {",
    "        const a = r + dr, b = c + dc;",
    "        if (grid[a]?.[b] !== 1) continue;",
    "        grid[a][b] = 2; fresh--;",
    "        next.push([a, b]);",
    "      }",
    "    queue = next; minutes++;",
    "  }",
    "  return fresh ? -1 : minutes;",
    "}",
  ].join("\n");
  const grid = [[2, 1, 1], [1, 1, 0], [0, 1, 1]];
  const R = grid.length, C = grid[0].length;
  const { snaps, snap } = recorder();
  const cells = grid.map((row) => row.map((v) => (v === 2 ? 0 : v === 1 ? "f" : "")));
  const style = {};
  grid.forEach((row, r) => row.forEach((v, c) => { if (v === 0) style[`${r},${c}`] = "ghost"; }));
  let queue = [], fresh = 0;
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    if (grid[r][c] === 2) queue.push([r, c]);
    if (grid[r][c] === 1) fresh++;
  }
  const visited = [...queue];
  let minutes = 0;
  const st = () => ({ cells: copy(cells), style: { ...style }, visited: visited.map((p) => [...p]),
    lists: { queue: queue.map(([r, c]) => `${r},${c}`) }, vars: { minutes, fresh } });
  snap("Minute 0", 9, st(), `Every rotten orange goes in the queue at once: a multi-source BFS. ${fresh} oranges are fresh (f); dashed cells are empty.`);
  while (queue.length && fresh) {
    const next = [];
    for (const [r, c] of queue) {
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = r + dr, b = c + dc;
        if (grid[a]?.[b] !== 1) continue;
        grid[a][b] = 2; fresh--;
        next.push([a, b]);
      }
    }
    queue = next; minutes++;
    for (const [a, b] of next) { cells[a][b] = minutes; visited.push([a, b]); }
    snap(`Minute ${minutes}`, 19, st(),
      `The whole queue is one wave: ${next.map(([a, b]) => `(${a},${b})`).join(" and ")} rot${next.length > 1 ? "" : "s"} at minute ${minutes}.`
      + (fresh ? ` ${fresh} fresh left.` : ` No fresh orange is left, so the answer is ${minutes}.`));
  }
  return { code, steps: toSteps(snaps) };
}

// 3. N-queens, n = 4: attacked cells are marked; a dead end backtracks and the undone queen is shown pruned.
function queens() {
  const code = [
    "function solve(n) {",
    "  const cols = [];",
    "  const safe = (r, c) => cols.every((q, i) => q !== c && Math.abs(q - c) !== r - i);",
    "  function place(r) {",
    "    if (r === n) return true;",
    "    for (let c = 0; c < n; c++) {",
    "      if (!safe(r, c)) continue;",
    "      cols.push(c);",
    "      if (place(r + 1)) return true;",
    "      cols.pop();",
    "    }",
    "    return false;",
    "  }",
    "  return place(0) ? cols : null;",
    "}",
  ].join("\n");
  const n = 4;
  const { snaps, snap } = recorder();
  const cols = [];
  let pruned = {}; // "r,c" → "pruned": queens undone since a shallower queen was last placed
  const safe = (r, c) => cols.every((q, i) => q !== c && Math.abs(q - c) !== r - i);
  const attackedBelow = (r0) => {
    const out = [];
    for (let r = r0; r < n; r++) for (let c = 0; c < n; c++) if (!safe(r, c)) out.push([r, c]);
    return out;
  };
  const board = () => Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) =>
    cols[r] === c || pruned[`${r},${c}`] ? "Q" : ""));
  const st = (r, extra = {}) => ({ cells: board(), style: { ...pruned }, rowPtr: { r }, lists: { cols: [...cols] }, ...extra });
  snap("Empty board", 2, st(0), "Place one queen per row, left to right, and back up when a row has no safe cell.");
  let undone = [];
  function place(r) {
    if (r === n) return true;
    for (let c = 0; c < n; c++) {
      if (!safe(r, c)) continue;
      cols.push(c);
      const back = undone.length
        ? `Backtracked: took back ${undone.join(", ")}; the dashed queen at ${undone.at(-1)} led nowhere. ` : "";
      const mark = attackedBelow(r + 1);
      snap(`Queen at (${r},${c})`, 8, st(r, { active: [r, c], ...(mark.length ? { mark } : {}) }),
        back + (r === n - 1 ? "Every row has a queen: a solution." : `The hatched cells below are attacked by some queen; row ${r + 1} can only use the rest.`));
      undone = [];
      if (place(r + 1)) return true;
      cols.pop();
      for (const k of Object.keys(pruned)) if (+k.split(",")[0] > r) delete pruned[k];
      pruned[`${r},${c}`] = "pruned";
      undone.push(`(${r},${c})`);
    }
    if (!undone.length) {
      snap(`Row ${r}: no safe cell`, 12, st(r, { mark: attackedBelow(r).filter(([a]) => a === r) }),
        `Every cell in row ${r} is attacked, so <code>place(${r})</code> returns false and the queen above is taken back.`);
    }
    return false;
  }
  place(0);
  return { code, steps: toSteps(snaps) };
}

export const TRACES = {
  "02 LCS": lcs(),
  "03 rotting oranges": oranges(),
  "04 N-queens": queens(),
};

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const [name, spec] of Object.entries(TRACES)) console.log(`// #${name} (${spec.steps.length} steps)\n${fence(spec)}\n`);
}
