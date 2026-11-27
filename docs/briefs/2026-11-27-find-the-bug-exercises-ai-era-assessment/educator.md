summary: The `kind=fix` block can already express find-the-bug (find + fix are graded mechanically, explain only as an mcq). Two d1b pilots pass snippets, validate and smoke. A small `kind=bug` widget would add a free-text "why" and enforce the find → explain → fix order.

# Educator: find-the-bug exercises (#9)

## The question

Can `::: exercise` express "AI-written code with a planted bug or wrong assumption; the learner finds it, explains it and fixes it"? If not, what must change?

## Learning goal of the exercise type

After one of these, the learner can **review plausible code they didn't write** and:
1. **Find:** produce a concrete input that breaks it. A failing test is the reviewer's real output; "looks wrong" isn't.
2. **Explain:** name the false assumption, not just the symptom.
3. **Fix:** change it so it meets the spec.

The point for the AI era: the code compiles, reads well, carries a confident comment and passes its own checks. The bug lives in an assumption, not in the syntax.

## Answer: yes for find + fix, partly for explain

**What works today, with no site change.** Find + fix go in one `kind=fix` block:
- The starter is the AI code (doc comment that states the wrong assumption, its own passing `console.log` checks) plus `const counterexample = …;`.
- `tests` test 1 holds a **private copy of the original** (`__ai`) and an oracle. It passes only if the learner's counterexample makes `__ai` disagree with the oracle. The learner can't cheat by editing the visible copy.
- Tests 2+ are the normal spec tests for the fixed function, with neutral failure messages ("wrong on a hidden input") so the fix tests don't hand over the counterexample.
- Hangs are made finite inside the tests: a step cap in `__ai`, or a `valueOf` read counter that throws. The starter then fails cleanly instead of timing out after 3 s.
- `tag="AI code review"` already renders as the block label.
- **Explain** becomes a follow-up `kind=mcq`: "which assumption is wrong?", with distractors that are other real bugs from the lesson. Graded, but it tests recognition, not production.

**Proof.** Both pilots are in a lab clone (`~/lab/tutor-agent/9/clone`). `npm run snippets` gives 12 checks with 0 failed (#18: solution passes 3/3, starter fails 3/3; #20: solution 2/2, starter 2/2). `validate` is clean and `smoke -- d1b` says "all good".
Adversarial checks:
- A different correct fix for #18 (closed range that remembers the match and keeps going left) passes.
- A plausible wrong fix for #20 (`lo + ((hi - lo) >> 1)`, still 32-bit) fails.

## The two pilots (full source in the appendix)

| block | bug | lesson goal it tests | why it's hard to find |
|---|---|---|---|
| #18 fix + #19 mcq | `firstIndexOf` uses exact-match search and claims "first occurrence" (wrong assumption) | goal 2 (lower bound), review #14 | `[2,2]` and `[1,2,2]` happen to return the right index. Only a longer run of duplicates (`[1,2,2,2,3]`, 2) exposes it |
| #20 fix + #21 mcq | `isqrt` "optimised" with `(lo + hi) >> 1` (planted bug) | goals 3 and 4 | Its big check, `10 ** 10`, passes by luck (the wrapped midpoint lands above the root). 2^31 returns -1 and 2^32 hangs. Checked in node |

Both are **transfer** items: the lesson teaches the bug (#07, #11, #14), and the exercise hides it in code that looks finished. That is the skill the card asks for. Block ids 18–21 are new; existing ids are untouched.

## Gaps, ranked

**Blocking:** none for authoring with today's format.

**Important**
1. **The "why" isn't produced, only recognised.** The mcq checks that the learner can pick the cause, not that they can state it. Free text can't be auto-graded without an LLM. *Judgment:* for one self-directed learner, writing the explanation and comparing it to a reference is worth more than a fourth mcq option.
2. **Order isn't enforced.** A learner can fix first, view "Show solution" after one run (it contains the counterexample), or brute-force test 1. That's acceptable for one honest learner, but the "find" signal in progress is weaker than it looks.
3. **The authoring pattern is fiddly.** Authors must copy the AI code into `tests`, write a step guard, keep messages neutral and keep the counterexample in the solution. It's easy to get wrong across many lessons. If we keep phase 1, the pattern needs a section in `content-format`.

**Nice-to-have**
4. The authoring rules for what makes code "look AI-written" (below) belong in `content-format`.
5. Smoke on this server: `smoke.mjs` uses `channel: "chrome"`, and neither `/usr/bin/google-chrome` nor `/opt/google/chrome` exists. I ran smoke in the clone against `~/.cache/ms-playwright/chromium-1255`. That's a separate card for the site side or devops.

## Recommendation

1. **Now (no site change):** adopt the pattern above (a `kind=fix` block plus an mcq) and merge the two d1b pilots. The PM gives them to `content-author` or applies them; `content-reviewer` is the gate. The cost is 4 blocks and about 200 source lines. The reviewer pass is the only open step.
2. **Next (site-builder card, if find-the-bug is going to be a regular exercise type):** add `kind=bug`, spec below. Estimate (judgment): one site-builder session, with about 20 lines in `build.mjs`, about 120 in the widget, about 25 in `run-snippets`, plus validator, spec and smoke. Once it exists, the #18/#20 pilots convert by deleting the hand-written test 1 and step guards.
3. **Later, optional:** the tutor grades saved explanations during `/study`. It costs tokens per session; decide after using 2.

## `kind=bug`: description for the site side (don't build here)

````markdown
::: exercise #18 kind=bug call=firstIndexOf tag="AI code review"
Prompt.
```js                 ← the AI code (starter, editable in the fix stage)
```js solution        ← fixed code; ALSO the oracle for the find stage
```js valid           ← optional: (a, x) => true | "message"  (domain check for the counterexample)
```js counterexample  ← the author's own args, e.g. `[1, 2, 2, 2, 3], 2`, which the gate proves
```js tests           ← spec tests for the fix stage only
```explain            ← reference explanation (required for kind=bug)
```hint               ← as today
:::
````

The widget runs three stages in order, each unlocked by the one before:
1. **Find.** The learner types the arguments for `call(...)`. The widget runs the *original* starter and `solution` on them in the sandbox. A different result (deep-equal), a throw, or a timeout counts as found. Until then it shows only the AI code's output, never the oracle's.
2. **Explain.** A textarea with at least about 15 words. Submitting reveals `explain` and asks for a self-mark: *got it / partly / missed*. The self-mark doesn't gate the pass.
3. **Fix.** The same behaviour as `kind=fix` today, with tests, hints and "Show solution" (shown only after stage 3 has been tried).

**Progress:** the block passes when find and fix both pass. `progress.js` also stores `{ args, explanation, selfMark }` for the block, so the exported `progress.json` carries the text for the tutor. This assumes progress records can hold a per-block payload. Check its export shape.

**Gate (`run-snippets`):**
- `solution` passes `tests`, and the starter fails them, as for fix.
- `valid(counterexample)` holds.
- On the counterexample, the starter's result differs from the solution's, or the starter throws or times out.

The validator checks that `kind=bug` has `call`, `counterexample` and `explain`.

## Authoring rules for "looks AI-written" (for content-format)

- A clean, confident doc comment that **states the false assumption** ("first occurrence", "`>> 1` is a fast floor"). Reading the comment against the code is the skill being trained.
- The AI's own checks are included and **pass**. "Green checks ≠ correct" is half the lesson.
- The bug survives the obvious small inputs and one "big" input. Check this with a probe before writing the prompt.
- Exactly one planted defect, and one the lesson teaches (transfer, not trivia). No syntax tells, odd names or dead code.
- The prompt states the input domain and every bound the tests enforce, like any fix exercise.

## Open risks

- **Judgment, not data:** that writing the counterexample is the best proof of "find". It matches how code review works. I haven't seen a learner try it.
- An mcq "explain" can be passed by elimination. #21's perfect-square distractor is deliberately tempting, and it's checked false (10^10 ± 1 also pass).
- #20 accepts `Math.floor(Math.sqrt(n))` as a fix. That's right for a reviewer, but different from #12's "no `Math.sqrt`". I left it allowed on purpose.

## Appendix: pilot source (inserted after #10 and after #12 in d1b)

`````markdown
::: exercise #18 kind=fix tag="AI code review"
**Review the AI's code.** An assistant was asked for `firstIndexOf(a, x)`: the index of the **first** occurrence of `x` in a sorted array, or -1, in O(log n). It returned the code below, and its own checks pass. Don't merge yet.
1. **Find:** set `counterexample` to `[a, x]`, with `a` sorted ascending, where `firstIndexOf` returns the wrong index.
2. **Fix** `firstIndexOf`.

Test contract: on your counterexample, the original code must disagree with `a.indexOf(x)`. The fixed code must match `a.indexOf(x)` on every input and read `a` at most 12 times on 1024 items.
```js
/**
 * Index of the first occurrence of x in sorted array a, or -1.
 * Binary search, O(log n).
 */
function firstIndexOf(a, x) {
  let lo = 0, hi = a.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (a[mid] === x) return mid;     // found the first match
    if (a[mid] < x) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}

console.log(firstIndexOf([1, 3, 5, 7], 5), firstIndexOf([1, 3, 5, 7], 4), firstIndexOf([2, 2], 2)); // 2 -1 0 ✓

// 1. Find: an input [a, x] where firstIndexOf is wrong
const counterexample = [[], 0];
```
```js tests
const __ai = function (a, x) {
  let lo = 0, hi = a.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (a[mid] === x) return mid;
    if (a[mid] < x) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
};
test("1. find: your input breaks the original", () => {
  assert(Array.isArray(counterexample) && Array.isArray(counterexample[0]), "counterexample must be [array, x]");
  const [a, x] = counterexample;
  assert(a.every((v, i) => i === 0 || a[i - 1] <= v), "a must be sorted ascending");
  assert(__ai(a, x) !== a.indexOf(x), "the original is right on this input");
});
test("2. fix: matches the spec", () => {
  const arrays = [[], [4], [1, 3, 5, 7], [2, 2], [1, 2, 2], [2, 2, 2], [1, 2, 2, 2, 3], [0, 0, 1, 3, 3, 3, 4, 8, 8, 9], Array(9).fill(5)];
  for (const a of arrays) for (let x = -1; x <= 10; x++)
    assert(firstIndexOf(a, x) === a.indexOf(x), "wrong on a hidden input");
});
test("3. fix: still O(log n)", () => {
  let reads = 0;
  const base = Array.from({ length: 1024 }, (_, i) => i >> 2);
  const a = new Proxy(base, { get(t, k) { if (typeof k === "string" && /^\d+$/.test(k)) reads++; return t[k]; } });
  assert(firstIndexOf(a, 200) === 800, "wrong on a large input");
  assert(reads <= 12, "read " + reads + " elements, expected <= 12");
});
```
```js solution
/**
 * Index of the first occurrence of x in sorted array a, or -1.
 * Lower bound, then check the slot. O(log n).
 */
function firstIndexOf(a, x) {
  let lo = 0, hi = a.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (a[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo < a.length && a[lo] === x ? lo : -1;
}

console.log(firstIndexOf([1, 3, 5, 7], 5), firstIndexOf([1, 3, 5, 7], 4), firstIndexOf([2, 2], 2)); // 2 -1 0 ✓

// 1. Find: an input [a, x] where firstIndexOf is wrong
const counterexample = [[1, 2, 2, 2, 3], 2];
```
```hint
The comment promises "first". Find the line that keeps that promise. If there isn't one, the bug is about duplicates.
```
```hint
`[2, 2]` and `[1, 2, 2]` happen to work. Trace where the first probe lands in a longer run of duplicates.
```
```hint
The fix is lower bound (#04) plus one check: is `a[lo]` really `x`?
```
```explain
An exact-match search stops at the first `a[mid] === x` it *probes*, and that can be any copy in a run of duplicates. `[1, 2, 2, 2, 3]` with `x = 2` probes index 2 first and returns it. The AI's checks used distinct values, plus one duplicate case that is right by luck. Reading the comment against the code finds the bug: nothing moves left after a match. Lower bound keeps `mid` as a candidate (`hi = mid`), so it lands on the first copy.
```
:::

::: exercise #19 kind=mcq
The AI's `firstIndexOf` in #18 passed its own checks. Which assumption in it is wrong?
- [ ] `(lo + hi) >> 1` overflows on large arrays
- [x] That the first matching index it probes is the first occurrence
- [ ] A closed range `[lo, hi]` needs `while (lo < hi)`
- [ ] It returns -1 too early when `x` is absent
```explain
Array lengths stay below 2^31, so the shift is safe here, and `<=` is right for a closed range. The flaw is the comment's claim: "first" requires the search to keep going left after a match, and exact-match search never does. See review #14: on duplicates, build on lower and upper bound, not on `===`.
```
:::

::: exercise #20 kind=fix tag="AI code review"
**Review the AI's code.** An assistant wrote `isqrt(n)` for `n` up to 10^15 and "optimised" the midpoint with a bit shift. Its checks pass, including `10 ** 10`.
1. **Find:** set `counterexample` to an integer `n` with `0 <= n <= 10 ** 15` where `isqrt` is wrong or never finishes.
2. **Fix** `isqrt`.

Test contract: on your `n`, the original must return a wrong value or run past 200 iterations. As in #12, the fix gets `n` as an object whose `valueOf` returns the number. It must be right for every tested `n` up to 10^15 and use `n` at most 70 times per call.
```js
/**
 * Integer square root: the largest r with r * r <= n.
 * Binary search on the answer; `>> 1` is a fast floor(x / 2).
 * Supports n up to 1e15.
 */
function isqrt(n) {
  let lo = 0, hi = n + 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (mid * mid <= n) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}

console.log(isqrt(99), isqrt(100), isqrt(10 ** 10)); // 9 10 100000 ✓

// 1. Find: an n where isqrt is wrong
const counterexample = 0;
```
```js tests
const __ai = function (n) {
  let lo = 0, hi = n + 1, steps = 0;
  while (lo < hi) {
    if (++steps > 200) return "no result after 200 iterations";
    const mid = (lo + hi) >> 1;
    if (mid * mid <= n) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
};
const __ref = function (n) {
  let lo = 0, hi = n + 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (mid * mid <= n) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
};
const __counted = (v) => { let reads = 0; return { valueOf() { if (++reads > 70) throw new Error("used n more than 70 times"); return v; } }; };
test("1. find: your n breaks the original", () => {
  const n = counterexample;
  assert(Number.isInteger(n) && n >= 0 && n <= 10 ** 15, "counterexample must be an integer in [0, 1e15]");
  assert(__ai(n) !== __ref(n), "the original is right on this n");
});
test("2. fix: right for small and huge n", () => {
  for (const v of [0, 1, 2, 3, 4, 99, 100, 2 ** 31 - 2, 2 ** 31, 2 ** 32, 10 ** 10, 10 ** 12, 10 ** 15, 999999999999999])
    assert(isqrt(__counted(v)) === __ref(v), "wrong on a hidden input");
});
```
```js solution
/**
 * Integer square root: the largest r with r * r <= n.
 * Binary search on the answer. Math.floor, not >> 1: lo + hi passes 2^31.
 * Supports n up to 1e15.
 */
function isqrt(n) {
  let lo = 0, hi = n + 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (mid * mid <= n) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}

console.log(isqrt(99), isqrt(100), isqrt(10 ** 10)); // 9 10 100000 ✓

// 1. Find: an n where isqrt is wrong
const counterexample = 2 ** 31;
```
```hint
The comment says `>> 1` is floor(x / 2). For which values of `x` is that true?
```
```hint
`>> 1` first converts its operand to a 32-bit signed int. Look at the first midpoint: `lo + hi` is `n + 1`.
```
```hint
`10 ** 10` passing proves nothing: after the wrap, its first midpoint happens to be positive and above the root. Try `n` just at or above 2^31.
```
```explain
`x >> 1` runs ToInt32 on `x` first: it takes `x` mod 2^32 and reads the result as signed. Once `lo + hi` passes 2^31 − 1, `mid` is garbage. For `n = 2 ** 31` the first `mid` is negative, `mid * mid > n` sends `hi` below `lo`, and the function returns -1. `2 ** 32` wraps to 0 and never finishes. `10 ** 10` survives because its first `mid` wraps to 705,032,704, which is positive and still above the root, so the rest of the search stays under 2^31. The AI's single "big" check happened to land on a survivor. `Math.floor((lo + hi) / 2)` stays exact up to 2^53.
```
:::

::: exercise #21 kind=mcq
The AI's `isqrt` in #20 returns the right answer for `10 ** 10` but -1 for `2 ** 31`. Why does the big check pass?
- [ ] 10^10 is a perfect square, so the search stops before the midpoint overflows
- [x] `>> 1` wraps `lo + hi` to 32 bits; for 10^10 the wrapped first midpoint happens to be positive and above the root, so the search recovers
- [ ] `mid * mid` loses precision above 2^53, and 10^10 stays below that
- [ ] `hi = n + 1` overflows only for `n >= 2 ** 31`
```explain
`10 ** 10 - 1` and `10 ** 10 + 1` pass too, so being a perfect square is not the reason. No JS number arithmetic here goes past 2^53, and `n + 1` is an ordinary double. The shift is the only 32-bit step, and whether its wrapped output stays usable depends on the bits. One passing big input proves nothing about the others. Test the boundary, 2^31.
```
:::
`````
