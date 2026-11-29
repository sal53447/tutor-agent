# Curriculum Index

_Data structures & algorithms, taught in JavaScript to an engineer with a Python background. Lessons are Markdown sources under `src/`, rendered to interactive pages (`npm run dev` → http://localhost:8080). Order and ids come from `assets/manifest.js`; see `CLAUDE.md` for how it's built._

---

## Data structures & algorithms (4 lessons) — `src/dsa/`

### Foundations — `foundations/`

- **d1a — Big-O by counting operations** — Counting operations in loop nests (add sequential, multiply nested, drop constants), shape → class (O(1) … O(2ⁿ)), hidden costs of `includes`/`indexOf`/`shift`/`splice`/string `+=`, Set/Map average O(1), worst vs average vs amortized (doubling array), space complexity; `x in set` and `deque.popleft()` bridges. Steps through an n² pair loop; read-counting tests force O(n).
- **d1b — Binary search and its invariant** — Exact-match search, lower bound on a half-open `[lo, hi)` range, choosing `lo < hi` vs `lo <= hi` from the loop invariant, the `lo = mid` infinite loop, float midpoint and overflow-safe `>> 1`, binary search on the answer (integer square root); `bisect_left`/`bisect_right` bridge. Steps through each probe; counted-reads tests enforce O(log n); AI code review find-the-bug exercises (write the counterexample, fix, say why) on `firstIndexOf` returning any match among duplicates and `isqrt` with a `(lo + hi) >> 1` midpoint.
- **d1c — Recursion and the call stack** — Frames pushed and popped with return values flowing back up, base case plus progress (and why `=== 0` fails when the step jumps), O(depth) stack space, `RangeError` at about 12.5k frames on node 24 with no tail-call optimisation (Python `RecursionError` bridge), and converting deep recursion to a loop with an explicit stack. Steps through fact(4) as a stack of frames; exercises predict the in/out order, fix a missing base case, and sum a 100,000-deep nested array with an explicit stack.

### Hashing and linear structures — `hashing-linear/`

- **d2b — Two pointers on arrays** — Converging `lo`/`hi` pair-sum on a sorted array and why discarding an end is safe, read/write (fast/slow) pointer to dedupe or partition in place (`moveZeros`) with the stale tail past `w`, two pointers vs O(n²) pair loop vs Set (time/space), numeric `sort((a, b) => a - b)`; `del`/`splice` and tuple-swap bridges. Steps through both pointer shapes; counted-reads/writes tests reject copies and `splice`.
