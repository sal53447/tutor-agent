// Pure, DOM-free stepper spec logic: carry-over merge, step resolution, shared checks.
// Used by the widget, build, validate and tests.

export const MERGING = new Set(["tree", "graph", "grid"]);
export const ONE_STEP = ["mark", "active", "deps"];
export const STATE_KEYS = {
  tree: ["level", "nodes", "showArray", "visited", "style", "badge", "pointers", "lists", "vars", "mark", "active"],
  graph: ["nodes", "edges", "lists", "vars", "mark", "active"],
  grid: ["cells", "rowHeads", "colHeads", "visited", "path", "style", "rowPtr", "colPtr", "lists", "vars", "active", "mark", "deps"],
};

const isPlain = (v) => v !== null && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype;

// Plain objects merge recursively; arrays and scalars replace; null removes a key.
export function mergeState(base, patch) {
  const out = {};
  for (const k of Object.keys(base || {})) out[k] = base[k];
  for (const k of Object.keys(patch || {})) {
    const v = patch[k];
    if (v === null) delete out[k];
    else if (isPlain(v) && isPlain(out[k])) out[k] = mergeState(out[k], v);
    else if (isPlain(v)) out[k] = mergeState({}, v);
    else out[k] = v;
  }
  return out;
}

function withoutOneStep(state) {
  const out = { ...state };
  for (const k of ONE_STEP) delete out[k];
  return out;
}

export function resolveSteps(kind, spec) {
  const steps = (spec && spec.steps) || [];
  if (!MERGING.has(kind)) return steps.map((s) => s.state || {});
  const out = [];
  steps.forEach((s, i) => {
    out[i] = mergeState(withoutOneStep(out[i - 1] || {}), s.state || {});
  });
  return out;
}

// Per-step kind checks: (resolvedState, spec) => string[]. Tasks 4, 9, 11 fill these in.
export const KIND_CHECKS = {
  tree: () => [],
  graph: () => [],
  grid: () => [],
};

// Optional spec-level checks, run once and reported at step 0: (spec) => string[].
export const SPEC_CHECKS = {};

export function stepperErrors(kind, spec) {
  if (!MERGING.has(kind)) return [];
  const steps = (spec && spec.steps) || [];
  const resolved = resolveSteps(kind, spec);
  const out = [];
  for (const msg of (SPEC_CHECKS[kind] ? SPEC_CHECKS[kind](spec) : [])) out.push({ step: 0, level: "error", msg });
  steps.forEach((s, i) => {
    const n = i + 1;
    for (const k of Object.keys(s.state || {})) {
      if (!STATE_KEYS[kind].includes(k)) {
        out.push({ step: n, level: "error", msg: `unknown key "${k}" (${kind} keys: ${STATE_KEYS[kind].join(", ")})` });
      }
    }
    for (const msg of KIND_CHECKS[kind](resolved[i], spec)) out.push({ step: n, level: "error", msg });
    if (i > 0 && JSON.stringify(resolved[i]) === JSON.stringify(resolved[i - 1]) && s.line === steps[i - 1].line) {
      out.push({ step: n, level: "warn", msg: `no visible change from step ${i}` });
    }
  });
  return out;
}
