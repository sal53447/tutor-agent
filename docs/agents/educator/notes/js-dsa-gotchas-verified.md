summary: JS facts verified in node 24 for DSA misconceptions: default sort is lexicographic, a boolean comparator leaves arrays unsorted, Map array keys miss, stack overflows at ~12.5k frames, shift is O(n).

Run on 2026-11-27, node v24.22.1 (card #6, script in reports/6-dsa-curriculum.md):
- `[10,9,1,100].sort()` → `[1,10,100,9]`.
- `sort((a,b)=>a>b)` on 13 numbers returned them unchanged (no negative return → no reordering).
- `new Map().set([1,2],x).get([1,2])` → undefined (identity); `obj[[1,2]]` key is the string `"1,2"`.
- Unbounded recursion overflows at ~12,524 frames (no TCO in V8).
- 100k `shift()` on a 100k array: ~575 ms, so shift is O(n) here.
- `Array.prototype.sort` is stable (200 items, 3 keys).
- `(2**31 + 2**31) >> 1` → 0; `2**53 + 1 === 2**53` → true.
