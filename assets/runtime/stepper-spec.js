// Pure, DOM-free stepper spec logic: carry-over merge, step resolution, shared checks.
// Used by the widget, build, validate and tests.

export const STEPPER_KINDS = ["queue", "chain", "timeline", "array", "tree"];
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
    else if (isPlain(v)) out[k] = mergeState(isPlain(out[k]) ? out[k] : {}, v);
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

// ---- tree ----

// LeetCode level order: only non-null nodes get child slots. key = index in `level`,
// pos = heap position (root 0, children 2p+1 / 2p+2).
export function parseLevel(level) {
  const nodes = [];
  if (!Array.isArray(level) || level.length === 0 || level[0] == null) return { nodes, leftover: 0 };
  const root = { key: 0, label: String(level[0]), pos: 0, depth: 0, parentKey: null };
  nodes.push(root);
  const queue = [root];
  let i = 1;
  while (queue.length && i < level.length) {
    const n = queue.shift();
    for (const off of [1, 2]) {
      if (i >= level.length) break;
      const v = level[i];
      if (v != null) {
        const child = { key: i, label: String(v), pos: 2 * n.pos + off, depth: n.depth + 1, parentKey: n.key };
        nodes.push(child);
        queue.push(child);
      }
      i++;
    }
  }
  let leftover = 0;
  for (let j = i; j < level.length; j++) if (level[j] != null) leftover++;
  return { nodes, leftover };
}

// Structure of a tree state. Keys are strings. depth = deepest node's depth (0-based; levels = depth + 1).
export function treeShape(state) {
  const hasLevel = state && state.level !== undefined, hasNodes = state && state.nodes !== undefined;
  const keys = new Set(), parent = new Map(), side = new Map(), errors = [];
  if (hasLevel === hasNodes) {
    return { form: null, keys, parent, side, depth: 0, errors: ['needs exactly one of "level" or "nodes"'] };
  }
  if (hasLevel) {
    const { nodes, leftover } = parseLevel(state.level);
    let depth = 0;
    for (const n of nodes) {
      const k = String(n.key);
      keys.add(k);
      parent.set(k, n.parentKey === null ? null : String(n.parentKey));
      side.set(k, n.parentKey === null ? undefined : n.pos % 2 ? "L" : "R");
      depth = Math.max(depth, n.depth);
    }
    if (leftover > 0) errors.push(`level has ${leftover} value(s) after the last slot`);
    return { form: "level", keys, parent, side, depth, errors };
  }
  const list = Array.isArray(state.nodes) ? state.nodes : [];
  for (const n of list) {
    const id = String(n && n.id);
    if (keys.has(id)) { errors.push(`duplicate node id "${id}"`); continue; }
    keys.add(id);
    parent.set(id, n.parent == null ? null : String(n.parent));
    side.set(id, n.side);
  }
  const sideCount = new Map();
  for (const id of keys) {
    const p = parent.get(id), sd = side.get(id);
    if (p !== null && !keys.has(p)) errors.push(`node "${id}" has unknown parent "${p}"`);
    if (sd !== undefined && sd !== "L" && sd !== "R") errors.push('side must be "L" or "R"');
    if (p !== null && (sd === "L" || sd === "R")) {
      const k = p + "\u0000" + sd;
      sideCount.set(k, (sideCount.get(k) || 0) + 1);
      if (sideCount.get(k) === 2) errors.push(`node "${p}" has two "${sd}" children`);
    }
  }
  // Cycles: one message per cycle, naming its first node in list order.
  const inCycle = new Set();
  for (const id of keys) {
    if (inCycle.has(id)) continue;
    const seen = new Set([id]);
    let cur = parent.get(id);
    while (cur !== null && keys.has(cur) && !seen.has(cur)) { seen.add(cur); cur = parent.get(cur); }
    if (cur === id) {
      errors.push(`node "${id}" is in a cycle`);
      let c = id;
      do { inCycle.add(c); c = parent.get(c); } while (c !== id);
    }
  }
  const depthOf = new Map();
  const depthFor = (id, guard = 0) => {
    if (depthOf.has(id)) return depthOf.get(id);
    const p = parent.get(id);
    const d = p === null || !keys.has(p) || inCycle.has(id) || guard > keys.size ? 0 : depthFor(p, guard + 1) + 1;
    depthOf.set(id, d);
    return d;
  };
  let depth = 0;
  for (const id of keys) depth = Math.max(depth, depthFor(id));
  return { form: "nodes", keys, parent, side, depth, errors };
}

const TREE_STYLES = ["pruned", "end", "ghost"];

export function treeStateErrors(state) {
  const shape = treeShape(state);
  if (!shape.form) return shape.errors;
  const out = [...shape.errors];
  const n = shape.keys.size;
  if (n > 15) out.push(`${n} nodes: at most 15 fit a phone`);
  if (n > 0 && shape.depth + 1 > 4) out.push(`${shape.depth + 1} levels: at most 4 fit a phone`);
  if (state.showArray && shape.form !== "level") out.push('"showArray" needs the "level" form');
  const has = (k) => shape.keys.has(String(k));
  const asList = (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
  for (const field of ["mark", "active", "visited"]) {
    for (const k of asList(state[field])) if (!has(k)) out.push(`${field} ${k} is not a node`);
  }
  for (const field of ["style", "badge"]) {
    for (const k of Object.keys(state[field] || {})) if (!has(k)) out.push(`${field} ${k} is not a node`);
  }
  for (const [k, v] of Object.entries(state.style || {})) {
    if (!TREE_STYLES.includes(v)) out.push(`style "${k}" must be ${TREE_STYLES.join("|")}`);
  }
  for (const [name, k] of Object.entries(state.pointers || {})) {
    if (!has(k)) out.push(`pointer ${name} = ${k} is not a node`);
  }
  return out;
}

// Per-step kind checks: (resolvedState, spec) => string[]. Tasks 9, 11 fill in graph and grid.
export const KIND_CHECKS = {
  tree: (state) => treeStateErrors(state),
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
