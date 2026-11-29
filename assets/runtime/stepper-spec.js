// Pure, DOM-free stepper spec logic: carry-over merge, step resolution, shared checks.
// Used by the widget, build, validate and tests.

export const STEPPER_KINDS = ["queue", "chain", "timeline", "array", "tree", "graph", "grid"];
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
  const steps = spec && Array.isArray(spec.steps) ? spec.steps : [];
  const stateOf = (s) => (s && isPlain(s.state) ? s.state : {});
  if (!MERGING.has(kind)) return steps.map((s) => (s && s.state) || {});
  const out = [];
  steps.forEach((s, i) => {
    out[i] = mergeState(withoutOneStep(out[i - 1] || {}), stateOf(s));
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
  if (hasLevel && !Array.isArray(state.level)) {
    return { form: null, keys, parent, side, depth: 0, errors: ['"level" must be an array'] };
  }
  if (hasNodes && !Array.isArray(state.nodes)) {
    return { form: null, keys, parent, side, depth: 0, errors: ['"nodes" must be an array'] };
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
  state.nodes.forEach((n, idx) => {
    if (!n || typeof n !== "object" || n.id == null) { errors.push(`node ${idx + 1} needs an "id"`); return; }
    const id = String(n.id);
    if (keys.has(id)) { errors.push(`duplicate node id "${id}"`); return; }
    keys.add(id);
    parent.set(id, n.parent == null ? null : String(n.parent));
    side.set(id, n.side);
  });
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

// ---- graph ----

const GRAPH_NODE_STATES = ["idle", "frontier", "current", "done", "white", "grey", "black"];
const GRAPH_EDGE_STATES = ["tree", "relaxed", "rejected", "chosen", "back"];

// Spec-level checks: the graph object once per stepper.
export function graphSpecErrors(graph) {
  if (!graph || typeof graph !== "object") return ['stepper kind=graph needs a spec-level "graph"'];
  const out = [];
  if (!Array.isArray(graph.nodes)) out.push('"nodes" must be an array');
  if (!Array.isArray(graph.edges)) out.push('"edges" must be an array');
  const nodes = Array.isArray(graph.nodes) ? graph.nodes : [];
  const edges = Array.isArray(graph.edges) ? graph.edges : [];
  if (nodes.length > 10) out.push(`${nodes.length} nodes: at most 10`);
  if (edges.length > 14) out.push(`${edges.length} edges: at most 14`);
  const ids = new Set();
  nodes.forEach((n, idx) => {
    if (!n || typeof n !== "object" || n.id == null) { out.push(`node ${idx + 1} needs an "id"`); return; }
    const id = String(n.id);
    if (ids.has(id)) out.push(`duplicate node id "${id}"`);
    ids.add(id);
  });
  const seen = new Set();
  edges.forEach((e, idx) => {
    if (!Array.isArray(e)) { out.push(`edge ${idx + 1} must be an array [from, to]`); return; }
    const [u, v, w] = e;
    const name = `${u}-${v}`;
    let ok = true;
    for (const end of [u, v]) if (!ids.has(String(end))) { out.push(`edge ${name}: unknown node "${end}"`); ok = false; }
    if (ok && String(u) === String(v)) { out.push(`edge ${name}: self-loops are not supported`); ok = false; }
    if (ok) {
      const dup = seen.has(name) || (!graph.directed && seen.has(`${v}-${u}`));
      if (dup) out.push(`duplicate edge ${name}`);
      seen.add(name);
    }
    if (graph.weighted) {
      if (typeof w !== "number" || !Number.isFinite(w)) out.push(`weighted graph: edge ${name} needs a number weight`);
    } else if (w !== undefined) out.push(`unweighted graph: edge ${name} has a weight`);
  });
  const placed = (n) => n && n.x !== undefined && n.y !== undefined;
  const any = nodes.some((n) => n && (n.x !== undefined || n.y !== undefined));
  if (any) {
    if (!nodes.every(placed)) out.push("give every node x and y, or none");
    else {
      const spot = new Map();
      for (const n of nodes) {
        if (n.id == null) continue;
        const id = String(n.id);
        if (!Number.isInteger(n.x) || n.x < 0 || n.x > 4) out.push(`node "${id}": x must be an integer 0–4`);
        if (!Number.isInteger(n.y) || n.y < 0 || n.y > 3) out.push(`node "${id}": y must be an integer 0–3`);
        const k = `${n.x},${n.y}`;
        if (spot.has(k)) out.push(`nodes "${spot.get(k)}" and "${id}" share a spot`);
        else spot.set(k, id);
      }
    }
  }
  return out;
}

// Canonical "u-v" of an existing edge ("v-u" too when undirected), else null.
export function edgeKey(graph, key) {
  const edges = (graph && Array.isArray(graph.edges)) ? graph.edges : [];
  for (const e of edges) {
    if (!Array.isArray(e)) continue;
    const [u, v] = e;
    if (key === `${u}-${v}`) return key;
    if (!graph.directed && key === `${v}-${u}`) return `${u}-${v}`;
  }
  return null;
}

export function graphStateErrors(state, spec) {
  const graph = spec && spec.graph;
  if (!graph || typeof graph !== "object" || !state) return [];
  const out = [];
  const ids = new Set((Array.isArray(graph.nodes) ? graph.nodes : []).map((n) => String(n && n.id)));
  const asList = (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
  for (const [id, st] of Object.entries(state.nodes || {})) {
    if (!ids.has(id)) { out.push(`node "${id}" in nodes is not a node`); continue; }
    if (st && st.state !== undefined && !GRAPH_NODE_STATES.includes(st.state)) {
      out.push(`node state "${id}" must be ${GRAPH_NODE_STATES.join("|")} (got ${JSON.stringify(st.state)})`);
    }
  }
  const named = new Map();
  for (const [key, st] of Object.entries(state.edges || {})) {
    const canon = edgeKey(graph, key);
    if (canon === null) { out.push(`edge "${key}" is not an edge`); continue; }
    if (named.has(canon)) out.push(`edges "${named.get(canon)}" and "${key}" name the same edge`);
    else named.set(canon, key);
    if (!GRAPH_EDGE_STATES.includes(st)) out.push(`edge state "${key}" must be ${GRAPH_EDGE_STATES.join("|")} (got ${JSON.stringify(st)})`);
  }
  for (const field of ["mark", "active"]) {
    for (const id of asList(state[field])) if (!ids.has(String(id))) out.push(`node "${id}" in ${field} is not a node`);
  }
  return out;
}

// ---- grid ----

const GRID_STYLES = ["pruned", "ghost"];
const GRID_MAX = 7;

export function gridStateErrors(state) {
  const cells = state && state.cells;
  if (!Array.isArray(cells) || cells.length === 0) return ['needs "cells" (rows of values)'];
  const out = [];
  const R = cells.length;
  const width = (row) => (Array.isArray(row) ? row.length : 0);
  const C = width(cells[0]);
  cells.forEach((row, r) => {
    if (!Array.isArray(row)) out.push(`row ${r} must be an array`);
    else if (r > 0 && width(row) !== C) out.push(`row ${r} has ${width(row)} cells, row 0 has ${C}`);
  });
  if (R > GRID_MAX || C > GRID_MAX) out.push(`${R}×${C} cells: at most ${GRID_MAX}×${GRID_MAX}`);
  if (state.rowHeads !== undefined && (!Array.isArray(state.rowHeads) || state.rowHeads.length !== R)) {
    out.push(`rowHeads has ${Array.isArray(state.rowHeads) ? state.rowHeads.length : 0} labels for ${R} rows`);
  }
  if (state.colHeads !== undefined && (!Array.isArray(state.colHeads) || state.colHeads.length !== C)) {
    out.push(`colHeads has ${Array.isArray(state.colHeads) ? state.colHeads.length : 0} labels for ${C} columns`);
  }
  const inside = (p) => Array.isArray(p) && p.length === 2 && Number.isInteger(p[0]) && Number.isInteger(p[1]) && p[0] >= 0 && p[0] < R && p[1] >= 0 && p[1] < C;
  const show = (p) => JSON.stringify(p);
  const pairs = (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
  if (state.active !== undefined && !inside(state.active)) out.push(`active ${show(state.active)} is outside the grid`);
  for (const field of ["mark", "deps", "visited", "path"]) {
    for (const p of pairs(state[field])) if (!inside(p)) out.push(`${field} ${show(p)} is outside the grid`);
  }
  if (state.deps !== undefined && state.active === undefined) out.push('"deps" needs "active"');
  const style = state.style && typeof state.style === "object" && !Array.isArray(state.style) ? state.style : {};
  for (const [k, v] of Object.entries(style)) {
    const m = /^(\d+),(\d+)$/.exec(k);
    if (!m) out.push(`style key "${k}" must be "r,c"`);
    else if (!inside([+m[1], +m[2]])) out.push(`style [${m[1]},${m[2]}] is outside the grid`);
    if (!GRID_STYLES.includes(v)) out.push(`style "${k}" must be ${GRID_STYLES.join("|")}`);
  }
  for (const [field, limit] of [["rowPtr", R], ["colPtr", C]]) {
    const ptrs = state[field] && typeof state[field] === "object" && !Array.isArray(state[field]) ? state[field] : {};
    for (const [name, i] of Object.entries(ptrs)) {
      if (!Number.isInteger(i) || i < 0 || i >= limit) out.push(`${field} ${name} = ${i} is outside the grid`);
    }
  }
  return out;
}

// Per-step kind checks: (resolvedState, spec) => string[].
export const KIND_CHECKS = {
  tree: (state) => treeStateErrors(state),
  graph: graphStateErrors,
  grid: gridStateErrors,
};

// Optional spec-level checks, run once and reported at step 0: (spec) => string[].
export const SPEC_CHECKS = {
  graph: (spec) => graphSpecErrors(spec && spec.graph),
};

const asObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

export function stepperErrors(kind, spec) {
  if (!MERGING.has(kind)) return [];
  if (!asObject(spec) || !Array.isArray(spec.steps)) return [{ step: 0, level: "error", msg: '"steps" must be an array' }];
  const steps = spec.steps;
  const resolved = resolveSteps(kind, spec);
  const out = [];
  for (const msg of (SPEC_CHECKS[kind] ? SPEC_CHECKS[kind](spec) : [])) out.push({ step: 0, level: "error", msg });
  steps.forEach((s, i) => {
    const n = i + 1;
    const err = (msg) => out.push({ step: n, level: "error", msg });
    if (!asObject(s)) { err("a step must be an object"); return; }
    if (s.state !== undefined && !isPlain(s.state)) { err('"state" must be an object'); return; }
    const patch = s.state || {};
    for (const k of Object.keys(patch)) {
      if (!STATE_KEYS[kind].includes(k)) err(`unknown key "${k}" (${kind} keys: ${STATE_KEYS[kind].join(", ")})`);
    }
    if (patch.lists !== undefined && patch.lists !== null) {
      if (!isPlain(patch.lists)) err('"lists" must be an object');
      else for (const [name, v] of Object.entries(patch.lists)) if (v !== null && !Array.isArray(v)) err(`list "${name}" must be an array`);
    }
    for (const msg of KIND_CHECKS[kind](resolved[i], spec)) err(msg);
    const prevStep = steps[i - 1];
    if (i > 0 && JSON.stringify(resolved[i]) === JSON.stringify(resolved[i - 1]) && s.line === (asObject(prevStep) ? prevStep.line : undefined)) {
      out.push({ step: n, level: "warn", msg: `no visible change from step ${i}` });
    }
  });
  return out;
}
