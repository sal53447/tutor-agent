summary: #9 asked whether `::: exercise` can do find-the-bug on AI code. Yes: `kind=fix` + a counterexample test + an mcq. Two d1b pilots pass all gates; a `kind=bug` widget was specified for the free-text "why".

# #9 find-the-bug

## Asked
Can the existing exercise block express "AI-written code with a planted bug; find, explain, fix"? What must change? Write two d1b examples and prove them with snippets.

## Tried
1. Read the content-format spec, d1b, the exercise branch of `build.mjs`, `widgets/exercise.js`, `harness.js` and `run-snippets.mjs`.
2. Probed candidate bugs in node (`probe.mjs`): which inputs the buggy versions get right by luck.
3. Wrote #18/#19 (firstIndexOf on duplicates) and #20/#21 (isqrt with `>> 1`) into a `board lab clone`. Ran build, snippets, validate and smoke.
4. Adversarial checks: swapped in an alternative correct fix (#18, passed) and a plausible wrong fix (#20, `lo + ((hi - lo) >> 1)`, failed).

## Found
- 12 snippet checks, 0 failed. #18 solution 3/3, starter fails 3/3. #20 solution 2/2, starter fails 2/2 (no timeout, thanks to the `valueOf` cap). validate clean, smoke "all good".
- `[2,2]` and `[1,2,2]` with x=2 return the right index from exact-match search; `[2,2,2]` and `[1,2,2,2,3]` don't.
- isqrt with `>> 1`: 10^10 and 10^10 ± 1 are right by luck; 2^31 - 1, 2^31, 3e9, 10^12 and 10^15 return -1; 2^32 hangs.
- Recommendation: use the pattern now; add `kind=bug` (find → explain → fix stages, solution as oracle, saved explanation) through a site-builder card if the type becomes regular. Spec in the brief.

## Didn't work
- `npm run smoke` on the dev server: Chrome isn't installed (`channel: "chrome"`). Playwright's default headless_shell-1148 is also missing. Fix used in the clone only: `executablePath` to chromium-1255.
- Appending a second `function firstIndexOf` to test a variant gives a redeclaration SyntaxError. Replace the function instead.

## Snippets
```js
// probe.mjs: which inputs survive the bugs
function isqrtAI(n){let lo=0,hi=n+1,s=0;while(lo<hi){if(++s>200)return "hang";const mid=(lo+hi)>>1;if(mid*mid<=n)lo=mid+1;else hi=mid;}return lo-1;}
for (const n of [99,100,2**31-2,2**31,2**32,10**10,10**10-1,10**10+1,2**31-1,3e9,10**12,10**15]) console.log(n, isqrtAI(n), Math.floor(Math.sqrt(n)));
function ai(a,x){let lo=0,hi=a.length-1;while(lo<=hi){const mid=(lo+hi)>>1;if(a[mid]===x)return mid;if(a[mid]<x)lo=mid+1;else hi=mid-1;}return -1;}
for (const [a,x] of [[[2,2],2],[[1,2,2],2],[[2,2,2],2],[[1,2,2,2,3],2]]) console.log(JSON.stringify(a), x, ai(a,x), a.indexOf(x));
```
```bash
# smoke without system Chrome (lab clone only)
sed -i 's/chromium.launch({ channel: "chrome", headless/chromium.launch({ executablePath: process.env.HOME + "\/.cache\/ms-playwright\/chromium-1255\/chrome-linux64\/chrome", headless/' scripts/smoke.mjs
npm run snippets -- content/dsa/foundations/d1b-binary-search.html && npm run validate && npm run smoke -- d1b
```
The full exercise sources (#18–#21) are in the appendix of docs/briefs/2026-11-27-find-the-bug-exercises-ai-era-assessment/educator.md.

## Lab files
- `pilot/block-a.md`, `pilot/block-b.md`: the pilot blocks. `pilot/d1b-with-pilots.md`: d1b with them inserted.
- `probe.mjs`: bug probes.
- `clone/`: board lab clone with d1b and smoke.mjs patched (never pushed).
