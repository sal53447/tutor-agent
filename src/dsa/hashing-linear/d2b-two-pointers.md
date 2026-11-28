---
id: d2b
title: Two pointers on arrays
goals:
  - Solve pair-sum on a sorted array with converging lo/hi pointers and argue why discarding an end is safe
  - Dedupe or partition an array in place with a read/write (fast/slow) pointer, and state what the invariant says about the written prefix
  - Recognise when two pointers replaces an O(n^2) pair loop or a Set, and state time and space
sources:
  - https://leetcode.com/problems/two-sum-ii-input-array-is-sorted/
  - https://leetcode.com/problems/remove-duplicates-from-sorted-array/
  - https://leetcode.com/problems/move-zeroes/
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/length
  - https://docs.python.org/3/tutorial/datastructures.html
gaps: []
---

::: concept #01
## Two indices, one invariant
Two pointers is a loop over an array with **two indices that only move forward in a fixed direction**, so the total movement is at most n and the loop is O(n). There are two shapes:

- **Converging** (`lo` from the left, `hi` from the right). Needs *sorted* input. Each step discards one end for good.
- **Read/write** (`r` scans, `w` trails behind). Works on any input. `a[0..w)` is the output built so far; `r` decides what goes in next.

Pair-sum is the standard converging case: find `i < j` with `a[i] + a[j] === t` in a sorted array. The brute force tries all n(n-1)/2 pairs. Two pointers tries at most n-1.

**Why skipping is safe.** Look at `s = a[lo] + a[hi]`.

- `s > t`: for every `k` in `[lo, hi)`, `a[k] >= a[lo]`, so `a[k] + a[hi] >= s > t`. `hi` pairs with nothing left, so `hi--` loses no answer.
- `s < t`: symmetrically `a[lo] + a[k] <= s < t` for every `k` in `(lo, hi]`. `lo++` loses no answer.

Invariant: *if any valid pair exists, both its indices are in `[lo, hi]`.* Each branch discards an index that provably is in no pair, so the invariant survives. `hi - lo` drops by 1 per iteration, so the loop ends in at most n-1 iterations. Same habit as d1b: say the invariant, then check that every branch keeps it and shrinks the range.
:::

::: stepper #02 kind=array title="Watch it run: pair-sum"
Sorted pair-sum, target 15. `sum` is `a[lo] + a[hi]`. The window is `[lo, hi]`, the only cells that can still be in an answer.
```json
{ "code": "let lo = 0, hi = a.length - 1;\nwhile (lo < hi) {\n  const s = a[lo] + a[hi];\n  if (s === t) return [lo, hi];\n  if (s < t) lo++;\n  else hi--;\n}\nreturn null;",
  "steps": [
    { "label": "Whole array", "line": 1, "note": "Invariant holds trivially: any answer is inside <em>[0, 6]</em>.",
      "state": { "cells": [1,3,4,6,8,11,15], "pointers": { "lo": 0, "hi": 6 }, "window": [0,6], "vars": { "t": 15, "sum": "-" } } },
    { "label": "1 + 15 = 16", "line": 3, "note": "Too big.",
      "state": { "cells": [1,3,4,6,8,11,15], "pointers": { "lo": 0, "hi": 6 }, "window": [0,6], "mark": [0,6], "vars": { "t": 15, "sum": 16 } } },
    { "label": "hi--", "line": 6, "note": "15 plus the <em>smallest</em> remaining value already overshoots, so 15 plus anything does. Index 6 is in no pair.",
      "state": { "cells": [1,3,4,6,8,11,15], "pointers": { "lo": 0, "hi": 5 }, "window": [0,5], "vars": { "t": 15, "sum": 16 } } },
    { "label": "1 + 11 = 12", "line": 3, "note": "Too small.",
      "state": { "cells": [1,3,4,6,8,11,15], "pointers": { "lo": 0, "hi": 5 }, "window": [0,5], "mark": [0,5], "vars": { "t": 15, "sum": 12 } } },
    { "label": "lo++", "line": 5, "note": "1 plus the <em>largest</em> remaining value is still short, so 1 pairs with nothing.",
      "state": { "cells": [1,3,4,6,8,11,15], "pointers": { "lo": 1, "hi": 5 }, "window": [1,5], "vars": { "t": 15, "sum": 12 } } },
    { "label": "3 + 11 = 14", "line": 3, "note": "One short.",
      "state": { "cells": [1,3,4,6,8,11,15], "pointers": { "lo": 1, "hi": 5 }, "window": [1,5], "mark": [1,5], "vars": { "t": 15, "sum": 14 } } },
    { "label": "lo++", "line": 5, "note": "Same argument: 3 is too small for every partner left.",
      "state": { "cells": [1,3,4,6,8,11,15], "pointers": { "lo": 2, "hi": 5 }, "window": [2,5], "vars": { "t": 15, "sum": 14 } } },
    { "label": "4 + 11 = 15", "line": 3, "note": "Equal to the target.",
      "state": { "cells": [1,3,4,6,8,11,15], "pointers": { "lo": 2, "hi": 5 }, "window": [2,5], "mark": [2,5], "vars": { "t": 15, "sum": 15 } } },
    { "label": "Return [2, 5]", "line": 4, "note": "Three pointer moves and four sums for seven elements. The brute force would have needed up to 21 sums. With no answer, <code>lo</code> meets <code>hi</code> and the loop exits with <code>null</code>.",
      "state": { "cells": [1,3,4,6,8,11,15], "pointers": { "lo": 2, "hi": 5 }, "window": [2,5], "mark": [2,5], "vars": { "t": 15, "sum": 15 } } }
  ] }
```
:::

::: playground #03 title="Try it: edge cases for pair-sum"
Try: change `t` to `100` (no pair, `null`), then to `2` (needs `1 + 1`: the answer is two *different* indices, so it is `null` with one `1`, and found once you add a second `1` to the array). Then change `lo < hi` to `lo <= hi` and use `t = 2` with one `1`: it now "finds" the element paired with itself.
```js
function pairSum(a, t) {
  let lo = 0, hi = a.length - 1;
  while (lo < hi) {
    const s = a[lo] + a[hi];
    if (s === t) return [lo, hi];
    if (s < t) lo++;
    else hi--;
  }
  return null;
}
const a = [1, 3, 4, 6, 8, 11, 15];
console.log(pairSum(a, 15), pairSum(a, 100), pairSum([-4, -1, 0, 2, 9], 8));
```
```output
[ 2, 5 ] null [ 1, 4 ]
```
:::

::: exercise #04 kind=complete title="Write pairSum"
Implement `pairSum(a, t)` for a **sorted ascending** array: return `[i, j]` with `i < j` and `a[i] + a[j] === t`, or `null`. Any valid pair is accepted. For 2000 items it may read at most 8000 elements (up to 4 per iteration), and copying the array (`slice`, spread, `Array.from`) is counted as too expensive, so an O(n²) loop fails even on a copy.
```js
function pairSum(a, t) {
  // TODO
}
```
```js tests
test("finds a pair", () => {
  const a = [1, 3, 4, 6, 8, 11, 15];
  const r = pairSum(a, 15);
  assert(r !== null && r[0] < r[1] && a[r[0]] + a[r[1]] === 15, "bad pair " + r);
});
test("negatives, duplicates, ends", () => {
  for (const [a, t] of [[[-4, -1, 0, 2, 9], 8], [[2, 2, 5], 4], [[1, 9], 10], [[-5, -3, -1], -8]]) {
    const r = pairSum(a, t);
    assert(r !== null && r[0] < r[1] && a[r[0]] + a[r[1]] === t, JSON.stringify([a, t]) + " -> " + r);
  }
});
test("no pair, no self-pair", () => {
  assert.equal(pairSum([1, 3, 4], 100), null);
  assert.equal(pairSum([1, 3, 4], 2), null);
  assert.equal(pairSum([5], 10), null);
  assert.equal(pairSum([], 0), null);
});
test("linear element reads", () => {
  let reads = 0;
  const base = Array.from({ length: 2000 }, (_, i) => i * 2);
  const a = new Proxy(base, { get(t, k) {
    if (typeof k === "string" && /^\d+$/.test(k)) reads++;
    else if (typeof t[k] === "function" || typeof k === "symbol") reads += 100000; // slice, spread, iteration: copying is not allowed
    return t[k];
  } });
  assert.equal(pairSum(a, 1), null);
  assert(reads <= 8000, "read " + reads + " elements, expected <= 8000");
});
```
```js solution
function pairSum(a, t) {
  let lo = 0, hi = a.length - 1;
  while (lo < hi) {
    const s = a[lo] + a[hi];
    if (s === t) return [lo, hi];
    if (s < t) lo++;
    else hi--;
  }
  return null;
}
```
```hint
Compare `a[lo] + a[hi]` with `t`. Which pointer moves when the sum is too small?
```
```hint
Loop while `lo < hi`: `lo === hi` would pair an element with itself.
```
:::

::: exercise #05 kind=mcq title="Why one pointer can move"
In pair-sum on a sorted array, `a[lo] + a[hi] > t`. Why is `hi--` safe?
- [ ] Because `a[hi]` is the largest element, and the largest element is never part of an answer.
- [x] Every remaining partner `a[k]` satisfies `a[k] >= a[lo]`, so `a[k] + a[hi] >= a[lo] + a[hi] > t`: `hi` pairs with nothing left.
- [ ] Because the loop would otherwise run more than n times.
- [ ] Because `lo` will visit `hi`'s partner later, so the pair is found anyway from the other side.
```explain
The proof uses sortedness twice: `lo` holds the *smallest* remaining value, so even the best partner overshoots. Any `a[hi]` can be in an answer in general; it is just not in one *among the indices still in range*. The last option is the common wrong mental model: the pair `(k, hi)` is never revisited, and does not need to be, because it was shown to fail.
```
:::

::: concept #06
## Read/write pointer: build the output in place
For "remove / keep some elements, in place, in O(1) extra space", use two indices moving the same way at different speeds: `r` reads every element once, `w` is where the next kept element goes. Always `w <= r`, so a write never clobbers an unread cell.

Invariant: *`a[0..w)` holds the kept elements so far, in order.* Dedupe on sorted input keeps `a[r]` iff it differs from the last kept one, `a[w-1]`. Comparing to the *last kept* (not `a[r-1]`) is what generalises to "keep at most 2 of each".

```js
function dedupe(a) {            // sorted input; returns the new length
  if (a.length === 0) return 0;
  let w = 1;                    // a[0] is always kept: a[0..1) is unique
  for (let r = 1; r < a.length; r++) {
    if (a[r] !== a[w - 1]) a[w++] = a[r];
  }
  return w;
}
```
The same skeleton partitions: `if (pred(a[r])) a[w++] = a[r]` keeps what satisfies `pred` in order. Cells at `[w, n)` afterwards are **stale leftovers**, not erased. The return value `w` is the only thing that says where the result ends. Truncate with `a.length = w` if the caller expects that.
:::

::: stepper #07 kind=array title="Watch it run: in-place dedupe"
Dedupe `[1,1,2,2,2,3]`. The window is the kept prefix `[0, w-1]`. Cells beyond it are scratch space: watch the stale tail.
```json
{ "code": "if (a.length === 0) return 0;\nlet w = 1;\nfor (let r = 1; r < a.length; r++) {\n  if (a[r] !== a[w - 1]) a[w++] = a[r];\n}\nreturn w;",
  "steps": [
    { "label": "Keep a[0]", "line": 2, "note": "The first element is always kept, so the prefix <code>[0, 1)</code> is trivially duplicate-free.",
      "state": { "cells": [1,1,2,2,2,3], "pointers": { "w": 1, "r": 1 }, "window": [0,0] } },
    { "label": "1 equals 1", "line": 4, "note": "<code>a[1] === a[w-1]</code>: a duplicate. Skip it. <code>w</code> stays.",
      "state": { "cells": [1,1,2,2,2,3], "pointers": { "w": 1, "r": 1 }, "window": [0,0], "mark": [1,0] } },
    { "label": "r = 2", "line": 3, "note": "<code>r</code> advances on its own.",
      "state": { "cells": [1,1,2,2,2,3], "pointers": { "w": 1, "r": 2 }, "window": [0,0] } },
    { "label": "2 differs from 1", "line": 4, "note": "New value, so it is appended at slot <code>w</code>.",
      "state": { "cells": [1,1,2,2,2,3], "pointers": { "w": 1, "r": 2 }, "window": [0,0], "mark": [2,0] } },
    { "label": "a[1] = 2, w = 2", "line": 4, "note": "The write lands on a cell <code>r</code> has already passed (<code>w <= r</code>), so nothing unread is lost.",
      "state": { "cells": [1,2,2,2,2,3], "pointers": { "w": 2, "r": 2 }, "window": [0,1], "mark": [1] } },
    { "label": "r = 3: 2 equals 2", "line": 4, "note": "Compared with <code>a[w-1] = a[1] = 2</code>. Skip.",
      "state": { "cells": [1,2,2,2,2,3], "pointers": { "w": 2, "r": 3 }, "window": [0,1], "mark": [3,1] } },
    { "label": "r = 5: 3 differs", "line": 4, "note": "<code>r = 4</code> was a skip too, same comparison as the last step. Now <code>3 !== 2</code>.",
      "state": { "cells": [1,2,2,2,2,3], "pointers": { "w": 2, "r": 5 }, "window": [0,1], "mark": [5,1] } },
    { "label": "a[2] = 3, w = 3", "line": 4, "note": "Appended at slot 2.",
      "state": { "cells": [1,2,3,2,2,3], "pointers": { "w": 3, "r": 5 }, "window": [0,2], "mark": [2] } },
    { "label": "r = 6, return 3", "line": 6, "note": "The loop ends and <code>w = 3</code> is the new length. Cells 3 and 4 hold stale 2s and cell 5 still holds the old 3: only <code>a[0..3)</code> is the answer.",
      "state": { "cells": [1,2,3,2,2,3], "pointers": { "w": 3, "r": 6 }, "window": [0,2] } }
  ] }
```
:::

::: bridge #08 title="Python bridge: dedupe and sort"
Python's dedupe idioms allocate: `list(dict.fromkeys(a))` or `[x for i, x in enumerate(a) if i == 0 or x != a[i-1]]`. The in-place version is `a[w] = a[r]` in a loop, then `del a[w:]` (JS: `a.length = w`).

The trap in both languages is the "obvious" in-place version: calling `del a[i]` / `a.splice(i, 1)` inside the loop. Each removal shifts the whole tail, so it is O(n²) in the worst case (all-duplicates input) even though no new list is made. The write pointer does one write per kept element and shifts nothing.

JS differences that bite: `a.sort()` with no comparator sorts as **strings** (`[10, 9, 1]` becomes `[1, 10, 9]`), so sort numbers with `(x, y) => x - y` before relying on sortedness. Python's `sort()` compares numbers as numbers. Swapping is `[a[i], a[j]] = [a[j], a[i]]`, the tuple-swap idiom, but it may allocate a temporary array (engines often optimise that away; measure before caring), so in a hot loop the three-line temp swap is the safe choice.
:::

::: exercise #09 kind=predict title="Predict the printout"
What does this print? (`dedupe` is the function from the concept above.)
```js
function dedupe(a) {
  if (a.length === 0) return 0;
  let w = 1;
  for (let r = 1; r < a.length; r++) {
    if (a[r] !== a[w - 1]) a[w++] = a[r];
  }
  return w;
}
const a = [1, 1, 2, 3, 3];
const k = dedupe(a);
console.log(k, a);
```
```output
3 [ 1, 2, 3, 3, 3 ]
```
```hint
Trace `w`. Two writes happen: `a[1] = 2` and `a[2] = 3`. Nothing clears the tail.
```
```explain
`w` ends at 3, and `a[0..3)` is `[1, 2, 3]`. The cells at 3 and 4 were never written, so they keep their original values (3 and 3). In-place algorithms hand back a length, not a clean array.
```
:::

::: exercise #10 kind=fix title="Fix the dedupe"
`dedupe(a)` should remove duplicates from a sorted array in place and return the new length. It uses the invariant "`a[0..w]` is unique" (inclusive), but returns `w`. Fix it so every test passes, and keep it O(n): at most `2n` writes for 1000 items.
```js
function dedupe(a) {
  let w = 0;
  for (let r = 1; r < a.length; r++) {
    if (a[r] !== a[w]) {
      w++;
      a[w] = a[r];
    }
  }
  return w;
}
```
```js tests
test("basic", () => {
  const a = [1, 1, 2, 2, 2, 3];
  const k = dedupe(a);
  assert.equal(k, 3);
  assert.equal(a.slice(0, k), [1, 2, 3]);
});
test("all distinct, all equal, single", () => {
  const b = [1, 2, 3];
  assert.equal(dedupe(b), 3);
  assert.equal(b, [1, 2, 3]);
  const c = [7, 7, 7, 7];
  assert.equal(dedupe(c), 1);
  assert.equal(c[0], 7);
  const d = [4];
  assert.equal(dedupe(d), 1);
});
test("empty array", () => {
  assert.equal(dedupe([]), 0);
});
test("in place, linear writes", () => {
  let writes = 0;
  const base = Array.from({ length: 1000 }, (_, i) => i >> 1);
  const a = new Proxy(base, { set(t, k, v) { writes++; t[k] = v; return true; } });
  const k = dedupe(a);
  assert.equal(k, 500);
  assert.equal(base.slice(0, k), Array.from({ length: 500 }, (_, i) => i));
  assert(writes <= 2000, "made " + writes + " writes");
});
```
```js solution
function dedupe(a) {
  if (a.length === 0) return 0;
  let w = 0;
  for (let r = 1; r < a.length; r++) {
    if (a[r] !== a[w]) {
      w++;
      a[w] = a[r];
    }
  }
  return w + 1;
}
```
```hint
After the loop, `a[0..w]` is unique: that is `w + 1` elements.
```
```hint
An empty array must still return 0, but `w + 1` gives 1 for it. Handle it before the loop.
```
:::

::: exercise #11 kind=complete title="Write moveZeros"
Implement `moveZeros(a)`: move every `0` to the end **in place**, keeping the order of the non-zero values. Return nothing. Mutate `a` itself. For 2000 items it may make at most 4000 writes, and calling array methods on `a` (`splice`, `sort`, `filter`) is charged as too many, so write the pointer loop yourself.
```js
function moveZeros(a) {
  // TODO
}
```
```js tests
test("basic", () => {
  const a = [0, 1, 0, 3, 12];
  moveZeros(a);
  assert.equal(a, [1, 3, 12, 0, 0]);
});
test("edges", () => {
  const e = [];
  moveZeros(e);
  assert.equal(e, []);
  const z = [0, 0];
  moveZeros(z);
  assert.equal(z, [0, 0]);
  const n = [2, -1, 5];
  moveZeros(n);
  assert.equal(n, [2, -1, 5]);
  const m = [0, 0, 4];
  moveZeros(m);
  assert.equal(m, [4, 0, 0]);
});
test("in place with linear writes", () => {
  let writes = 0;
  const base = Array.from({ length: 2000 }, (_, i) => (i % 2 === 0 ? 0 : i));
  const a = new Proxy(base, {
    set(t, k, v) { writes++; t[k] = v; return true; },
    get(t, k) { if (typeof t[k] === "function" || typeof k === "symbol") writes += 100000; return t[k]; }
  });
  moveZeros(a);
  assert.equal(base.slice(0, 1000), Array.from({ length: 1000 }, (_, i) => 2 * i + 1));
  assert.equal(base.slice(1000).every((v) => v === 0), true);
  assert(writes <= 4000, "made " + writes + " writes");
});
```
```js solution
function moveZeros(a) {
  let w = 0;
  for (let r = 0; r < a.length; r++) {
    if (a[r] !== 0) a[w++] = a[r];
  }
  while (w < a.length) a[w++] = 0;
}
```
```hint
Copy each non-zero value to `a[w++]`: that is the read/write pointer from the dedupe.
```
```hint
After the scan, `a[0..w)` is the answer prefix. What must `[w, n)` become?
```
:::

::: exercise #12 kind=mcq title="Unsorted pair-sum: pick the claim"
You have an **unsorted** array of a million numbers and need to know whether any two sum to `t`. Which statement is correct?
- [ ] Converging two pointers on the unsorted array is O(n) time and O(1) space, so it beats everything else.
- [x] A Set of seen values gives O(n) average time, O(n) space. Sorting first then running converging pointers gives O(n log n) time (the sort dominates) and the scan itself needs no extra space.
- [ ] Sorting first then converging pointers is O(n²), because it compares `lo` against every `hi`.
- [ ] Brute force and the Set approach are both O(n²) in time, so the choice only affects memory.
```explain
Converging pointers rely on sortedness for the "safe to discard" proof; on unsorted input they silently miss pairs. After sorting, the scan is O(n): each iteration moves a pointer and at most n-1 iterations run. The Set trades O(n) memory for skipping the sort. Sorting also loses the original indices, which matters if you must return them.
```
:::

::: review #13 title="Review: two pointers in practice"
- **Using converging pointers on unsorted data.** It returns a confident wrong `null`. Sort first (with `(x, y) => x - y`, never bare `sort()`) or use a Set. Say which in the code.
- **`lo <= hi` in pair-sum.** An element pairs with itself: `[1, 9]` with `t = 2` reports `[0, 0]`. `lo < hi` is part of the problem statement (two distinct indices).
- **Returning a length without documenting the stale tail.** Callers that keep using `a` see leftovers. Either truncate (`a.length = w`) or make the length part of the function's contract.
- **Mutating the caller's array.** In-place is a feature only when stated. If the input is shared, copy first and spend O(n) space.
- **`splice` or `shift` inside a scan loop.** Each shifts the tail: O(n) per call, so O(n²) overall. Use the write pointer.
:::

::: recall #14 title="Recall: two pointers"
### Pair-sum on a sorted array: what do you do when a[lo] + a[hi] is greater than the target?
`hi--`. Every remaining partner is at least `a[lo]`, so `a[hi]` plus anything left overshoots; `hi` is in no pair.

### Time and extra space of converging two-pointer pair-sum?
O(n) time (each step moves a pointer, at most n-1 steps), O(1) extra space. The input must already be sorted.

### What is the invariant of converging two pointers on pair-sum?
If a valid pair exists, both of its indices are in `[lo, hi]`.

### In the read/write pointer pattern, what does `a[0..w)` hold and why is w <= r?
The kept output so far, in order. `w` only advances when `r` reads an element, so writes never overwrite unread cells.

### In-place dedupe of a sorted array: compare a[r] against what?
The last kept element `a[w - 1]`, not `a[r - 1]`. Return `w` as the new length; the tail beyond it is stale.

### Why is calling splice inside a loop to remove elements slow?
Each splice shifts the tail, O(n) per removal, so O(n²) worst case. A write pointer does O(1) per element.

### Unsorted pair-sum: Set versus sort plus two pointers?
Set: O(n) average time, O(n) space. Sort then converge: O(n log n) time, scan uses O(1) extra space, original indices are lost.

### What does Array.prototype.sort do with no comparator in JS?
It sorts by string value, so `[10, 9, 1]` becomes `[1, 10, 9]`. Pass `(x, y) => x - y` for numbers.
:::
