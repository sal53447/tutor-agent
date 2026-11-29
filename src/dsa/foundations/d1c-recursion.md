---
id: d1c
title: Recursion and the call stack
goals:
  - Trace a recursive call on the call stack, saying when each frame is pushed and popped and how return values flow back
  - Write a base case and a step that makes progress toward it, and spot a recursion where one is missing or the argument never shrinks
  - Convert a recursion that overflows the stack into a loop with an explicit stack
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Errors/Too_much_recursion
  - https://docs.python.org/3/library/sys.html#sys.getrecursionlimit
  - https://github.com/tc39/proposal-ptc-syntax
  - node 24.22.1, "node --v8-options": --stack-size default 984 (kB); measured ~12.5k frames for an empty one-argument function
gaps:
  - "No recursion-tree visual: a call-tree stepper kind exists only as a design on another card. The stepper here shows the stack of one linear call chain (chain kind), so branching recursion (two calls per frame) is not drawn."
  - "The frame limit is a byte limit (~984 kB), so the exact depth depends on frame size and engine. The lesson says ~12.5k on node 24 and tells the learner to measure; browsers differ."
---

::: concept #01
## Every call is a frame; every frame waits
A function calls itself on a *smaller* version of the problem and trusts that call to be right. Two parts make that sound:

- **Base case**: an input answered directly, with no further call.
- **Progress**: every recursive call gets an input strictly closer to a base case.

Mechanically, each call pushes a **frame** on the call stack: its arguments, its locals, and *where to resume* in the caller. The caller does not finish: it sits below, paused mid-expression, until the callee returns. Then the frame is popped and the return value is substituted into the paused expression.

So `n * fact(n - 1)` multiplies **after** `fact(n - 1)` returns, on the way back up. The work before the call happens on the way down, the work after happens on the way up, and the stack is deepest at the base case.

The cost: depth `n` means `n` frames alive at once, so recursion uses **O(depth) stack space** on top of whatever the algorithm needs. `fact(n)` is O(n) time and O(n) space.
:::

::: stepper #02 kind=chain title="Watch it run: fact(4) on the stack"
Each box is a live frame, oldest first; the active one is the top of the stack.
```json
{ "code": "function fact(n) {\n  if (n <= 1) return 1;       // base case\n  return n * fact(n - 1);     // progress: n shrinks\n}\nfact(4);",
  "steps": [
    { "label": "fact(4) pushed", "line": 5, "note": "The first frame. <code>n = 4</code> is not a base case, so it will call <code>fact(3)</code> and wait.",
      "state": { "nodes": [ { "id": "f4", "label": "fact(4)", "fields": ["n = 4", "waiting: 4 * fact(3)"] } ], "edges": [], "active": ["f4"] } },
    { "label": "fact(3) pushed", "line": 3, "note": "<code>fact(4)</code> is paused mid-expression. It stays on the stack.",
      "state": { "nodes": [ { "id": "f4", "label": "fact(4)", "fields": ["n = 4", "waiting: 4 * fact(3)"] }, { "id": "f3", "label": "fact(3)", "fields": ["n = 3", "waiting: 3 * fact(2)"] } ], "edges": [["f4", "f3", "calls"]], "active": ["f3"] } },
    { "label": "fact(2) pushed", "line": 3, "note": "Three frames alive, and no multiplication has happened yet.",
      "state": { "nodes": [ { "id": "f4", "label": "fact(4)", "fields": ["n = 4", "waiting: 4 * fact(3)"] }, { "id": "f3", "label": "fact(3)", "fields": ["n = 3", "waiting: 3 * fact(2)"] }, { "id": "f2", "label": "fact(2)", "fields": ["n = 2", "waiting: 2 * fact(1)"] } ], "edges": [["f4", "f3", "calls"], ["f3", "f2", "calls"]], "active": ["f2"] } },
    { "label": "fact(1): base case", "line": 2, "note": "<code>n &lt;= 1</code>: this frame returns 1 without calling anything. Stack depth is at its maximum, 4.",
      "state": { "nodes": [ { "id": "f4", "label": "fact(4)", "fields": ["n = 4", "waiting: 4 * fact(3)"] }, { "id": "f3", "label": "fact(3)", "fields": ["n = 3", "waiting: 3 * fact(2)"] }, { "id": "f2", "label": "fact(2)", "fields": ["n = 2", "waiting: 2 * fact(1)"] }, { "id": "f1", "label": "fact(1)", "fields": ["n = 1", "base case: returns 1"] } ], "edges": [["f4", "f3", "calls"], ["f3", "f2", "calls"], ["f2", "f1", "calls"]], "active": ["f1"] } },
    { "label": "fact(1) popped", "line": 3, "note": "The 1 flows into the paused expression in <code>fact(2)</code>, which can now compute <code>2 * 1</code>.",
      "state": { "nodes": [ { "id": "f4", "label": "fact(4)", "fields": ["n = 4", "waiting: 4 * fact(3)"] }, { "id": "f3", "label": "fact(3)", "fields": ["n = 3", "waiting: 3 * fact(2)"] }, { "id": "f2", "label": "fact(2)", "fields": ["n = 2", "got 1: returns 2 * 1 = 2"] } ], "edges": [["f4", "f3", "calls"], ["f3", "f2", "calls"]], "active": ["f2"] } },
    { "label": "fact(2) popped", "line": 3, "note": "Returns 2 to <code>fact(3)</code>: the multiplications happen on the way <em>up</em>.",
      "state": { "nodes": [ { "id": "f4", "label": "fact(4)", "fields": ["n = 4", "waiting: 4 * fact(3)"] }, { "id": "f3", "label": "fact(3)", "fields": ["n = 3", "got 2: returns 3 * 2 = 6"] } ], "edges": [["f4", "f3", "calls"]], "active": ["f3"] } },
    { "label": "fact(3) popped", "line": 3, "note": "Returns 6.",
      "state": { "nodes": [ { "id": "f4", "label": "fact(4)", "fields": ["n = 4", "got 6: returns 4 * 6 = 24"] } ], "edges": [], "active": ["f4"] } },
    { "label": "fact(4) popped", "line": 5, "note": "The stack is empty and the caller receives 24. Four pushes, four pops, in last-in-first-out order.",
      "state": { "nodes": [ { "id": "done", "label": "result", "fields": ["fact(4) = 24", "stack is empty"] } ], "edges": [], "active": ["done"] } }
  ] }
```
:::

::: playground #03 title="Try it: hit the stack limit"
`down` has no base case, so it recurses until the engine stops it. The limit is a *stack size in bytes*, not a fixed number of calls. Try: add `console.log(d)` inside the `catch` to see your engine's depth (about 12.5k on node 24, different in a browser); give `down` five extra parameters and the depth shrinks; change `1000` to `1e5` and the third value flips to `false`.
```js
let d = 0;
function down() { d++; down(); }
try {
  down();
} catch (e) {
  console.log(e.name, e instanceof RangeError, d > 1000, d < 1e6);
}
```
```output
RangeError true true true
```
:::

::: bridge #04 title="Python bridge: RecursionError vs RangeError"
Python caps depth by *count*: `sys.getrecursionlimit()` is 1000, and the failure is `RecursionError`. JavaScript caps the stack by *size* (V8: about 984 kB, ~12.5k small frames on node 24) and throws `RangeError: Maximum call stack size exceeded`. You can catch both, but neither is a fix.

```py
import sys
sys.getrecursionlimit()   # 1000: counts frames
sys.setrecursionlimit(10**6)   # may crash the interpreter instead: C stack is real
```

> [!warn] No tail-call optimisation
> Neither Python nor V8 turns `return f(n - 1, acc * n)` into a loop. ES2015 specified proper tail calls, but only Safari ever shipped them, so don't write JS that relies on it. A deep recursion is a loop you must write yourself (#09).
:::

::: concept #05
## Base case and progress: what breaks without them
Two bugs, both ending in the same `RangeError`:

1. **Missing base case.** `sum(a, i)` that returns `a[i] + sum(a, i + 1)` has nothing to stop it: past the end `a[i]` is `undefined`, the sum becomes `NaN`, and the calls continue forever. Ask first: *what is the smallest input, and what do I return for it?*
2. **No progress.** The base case exists but the argument skips it or never moves toward it. `down(n - 2)` with a base case `n === 0` works for even `n` and overflows for odd `n`, since `5, 3, 1, -1, …` never hits 0. `f(n)` calling `f(n)` is the degenerate case.

Check progress with a **measure** that is a non-negative integer and strictly drops on each call: `n`, or `a.length - i`. If the base case is "measure is 0 (or ≤ 0)", the recursion must end. Use `<=` or `<` for the base case rather than `===` when the step could jump past it.

Both bugs show up as a `RangeError` rather than a hang, which is a useful accident: the stack is the safety net that a `while (true)` loop doesn't have. Recursion that *branches* (two calls per frame: trees, memoisation, backtracking) comes in d2d, d3b, d4a/d4b, d6a and d6c; the base case and progress rules carry over unchanged.
:::

::: exercise #06 kind=predict title="Before and after the call"
Each call logs on the way down and on the way up. What does this print? (Entries are joined with spaces.)
```js
const log = [];
function f(n) {
  log.push("in" + n);
  if (n > 0) f(n - 1);
  log.push("out" + n);
}
f(2);
console.log(log.join(" "));
```
```output
in2 in1 in0 out0 out1 out2
```
```hint
Draw the stack. When does `out2` get pushed: before or after `f(1)` returns?
```
```explain
Work before the recursive call runs on the way down (`in2 in1 in0`); work after it runs as each frame resumes, deepest first (`out0 out1 out2`). The stack unwinds in reverse order of the calls.
```
:::

::: exercise #07 kind=fix title="Fix the recursion"
`sum(a)` should return the sum of the numbers in `a` (`0` for an empty array) by recursing on the index `i`. As written it never stops. A call counter turns the overflow into a quick error so the tests can report it. Fix the bug.
```js
let calls = 0;
function sum(a, i = 0) {
  if (++calls > 500) throw new Error("did not stop");
  return a[i] + sum(a, i + 1);
}
```
```js tests
test("sums a list", () => {
  calls = 0;
  assert.equal(sum([1, 2, 3, 4]), 10);
});
test("empty and single", () => {
  calls = 0;
  assert.equal(sum([]), 0);
  calls = 0;
  assert.equal(sum([7]), 7);
});
test("negatives and zeros", () => {
  calls = 0;
  assert.equal(sum([-5, 0, 5, 9]), 9);
});
test("one call per element plus the base case", () => {
  calls = 0;
  sum([1, 2, 3, 4, 5]);
  assert(calls <= 6, "made " + calls + " calls, expected at most 6");
});
```
```js solution
let calls = 0;
function sum(a, i = 0) {
  if (++calls > 500) throw new Error("did not stop");
  if (i >= a.length) return 0;
  return a[i] + sum(a, i + 1);
}
```
```hint
What is the smallest input here? Which `i` means "no elements left"?
```
```hint
Add a line at the top that returns a value for that case, before `a[i]` is read.
```
:::

::: exercise #08 kind=predict title="Which inputs finish?"
Predict the array. `catch` records the error name.
```js
function down(n) { return n === 0 ? "done" : down(n - 2); }
const r = [];
for (const n of [4, 5]) {
  try { r.push(down(n)); } catch (e) { r.push(e.name); }
}
console.log(r);
```
```output
[ 'done', 'RangeError' ]
```
```hint
Write out the arguments for `n = 5`: does the sequence ever equal 0?
```
```explain
`4, 2, 0` reaches the base case. `5, 3, 1, -1, -3, …` steps over it forever. A base case of `n <= 0` would make both finish: the step can jump, so the test must be an inequality.
```
:::

::: concept #09
## Doing the stack's job yourself
The engine's stack is a fixed, small resource. The same bookkeeping can live in a JS array on the heap, which grows to millions of entries. The conversion:

1. Put the work still to do on an explicit stack (`const stack = [x]`).
2. `while (stack.length)`: pop one item.
3. If it is a base case, fold it into the result. Otherwise push its sub-problems.

That is the call stack with the frame reduced to what you need. For a **linear** recursion like `sum(a, i)` the stack never holds more than one item, so it collapses to a plain loop with an accumulator. For a **branching** one, like summing a deeply nested array, the stack holds the pending siblings: pop one, and either add it or push its children.

```js
function sum(a) {              // was: i >= a.length ? 0 : a[i] + sum(a, i + 1)
  let total = 0;
  for (let i = 0; i < a.length; i++) total += a[i];   // the frame's i and pending "a[i] +" became two variables
  return total;
}
```

When order matters you need more in each frame, such as the index to resume from, or a marker for "children done, now combine". Pushing `[array, nextIndex]` pairs is the general form. A sum is order-independent, so plain items suffice here.

> [!warn] Recursion depth is an input property
> A recursion that works on every test and overflows in production is usually depth, not logic: a 100,000-element list, a degenerate tree, user-controlled nesting. If depth can grow with `n`, either bound it or use the explicit stack. Raising `--stack-size` is a workaround for one machine, not a fix.
:::

::: exercise #10 kind=complete title="Sum a deeply nested array"
Implement `sumNested(x)`: `x` is a number, or an array of numbers and arrays, nested to any depth; return the sum of all numbers (`0` for no numbers). Use an **explicit stack**, no recursion: the tests nest 100,000 levels deep, which overflows the engine's stack, and your loop has to handle that.
```js
function sumNested(x) {
  // TODO
}
```
```js tests
function build(depth) {
  let x = 1;
  for (let i = 0; i < depth; i++) x = [1, x];
  return x;
}
test("a number and small nests", () => {
  assert.equal(sumNested(5), 5);
  assert.equal(sumNested([]), 0);
  assert.equal(sumNested([1, [2, [3, [4]]], 5]), 15);
  assert.equal(sumNested([[], [[]], [0]]), 0);
  assert.equal(sumNested([-1, [-2, 3]]), 0);
});
test("the recursive version cannot do the deep input", () => {
  const rec = (x) => Array.isArray(x) ? x.reduce((s, c) => s + rec(c), 0) : x;
  assert.throws(() => rec(build(100000)));
});
test("100,000 levels deep", () => {
  assert.equal(sumNested(build(100000)), 100001);
});
```
```js solution
function sumNested(x) {
  let total = 0;
  const stack = [x];
  while (stack.length) {
    const v = stack.pop();
    if (Array.isArray(v)) for (const c of v) stack.push(c);
    else total += v;
  }
  return total;
}
```
```hint
Start with `const stack = [x]`. What do you do with an item that is a number? With one that is an array?
```
```hint
`Array.isArray(v)` tells them apart. Push each child of an array; add each number to a running total.
```
:::

::: exercise #11 kind=mcq title="Recursive sum of a long array"
`sum(a, i)` has a correct base case and returns `a[i] + sum(a, i + 1)`. You call it on an array of 100,000 numbers in Node. What happens?
- [ ] It returns the sum: O(n) time, and recursion needs no memory beyond the array.
- [ ] It returns the sum: V8 turns the self-call into a loop, as a tail call.
- [ ] It throws `RangeError` only if the base case is missing; with one, the stack grows as needed.
- [x] It throws `RangeError`: 100,000 frames are alive at once at the deepest point, and the stack holds only about 12.5k.
```explain
Correct base case or not, depth is what counts, and depth here is n. The stack has a fixed byte budget (about 984 kB), unlike the heap. V8 does no tail-call optimisation, and this call is not even in tail position (the addition happens after it returns). Use a loop, or an explicit stack when the recursion branches.
```
:::

::: review #12
- **Depth is user-controlled.** Recursing over a list, a path, or a parsed document nested by someone else is a denial-of-service waiting for one long input. Bound the depth, or iterate. Catching `RangeError` only works as a last-resort guard.
- **Don't tune the stack size.** `node --stack-size=…` can segfault the process once it exceeds the OS thread stack, and it hides the real problem.
- **Measure before quoting a limit.** The depth depends on frame size, engine, and JIT tier; test on the target runtime.
- **Guard against no progress in debugging.** A depth or call counter that throws a clear error beats a minute of `Maximum call stack size exceeded` with a deep trace.
:::

::: recall #13
### What are the two parts every correct recursion needs?
A base case (an input answered with no recursive call) and progress (each call's input is strictly closer to a base case).

### When does a recursive call's own multiplication or addition run: before or after the callee returns?
After. The caller's frame waits, paused mid-expression; work before the call runs on the way down, work after it runs on the way back up.

### How much stack space does a recursion of depth d use?
O(d) frames alive at once, even when the algorithm needs no other memory.

### What error does too-deep recursion give in JS, and what is Python's equivalent?
`RangeError: Maximum call stack size exceeded` in JS (limit is a byte size, about 12.5k small frames on node 24). `RecursionError` in Python (limit is a count, 1000 by default).

### Does V8 optimise tail calls?
No. Proper tail calls were in ES2015, but only Safari shipped them. Rewrite deep recursion as a loop.

### How do you turn a deep recursion into a loop?
Keep an explicit stack of pending work in an array: pop an item, fold it into the result if it is a base case, otherwise push its sub-problems.

### Why test a base case with `<=` rather than `===` when the step is `n - 2`?
The step can jump over the base value (5, 3, 1, -1, …) and never stop. An inequality catches every value that has gone past it.
:::
