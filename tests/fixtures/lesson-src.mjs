// A small lesson source with one block of every interesting type; shared by build and portal tests.
export const SRC = `---
id: x1a
title: Fixture
goals: [a]
---

::: concept #01
## Heading
Text with \`a < b\`.

> [!warn] Careful
> inside callout

\`\`\`js
if (a < b) {}
\`\`\`
:::

::: stepper #02 kind=array
\`\`\`json
{ "steps": [{ "label": "s", "state": { "cells": [1] } }, { "label": "t", "state": { "cells": [2] } }] }
\`\`\`
:::

::: playground #03
Try it.
\`\`\`js
console.log(1 < 2);
\`\`\`
\`\`\`output
true
\`\`\`
:::

::: exercise #04 kind=complete
Do it.
\`\`\`js
function f() {}
\`\`\`
\`\`\`js tests
test("t", () => assert.equal(f(), 1));
\`\`\`
\`\`\`js solution
function f() { return 1; }
\`\`\`
\`\`\`hint
Return **one**.
\`\`\`
:::

::: exercise #05 kind=mcq
Pick.
- [ ] no
- [x] \`yes\`
:::

::: recall #06
### Q one?
A one.

### Q two?
A two.
:::
`;
