// Shared by the trace generators in this folder: record full states while an algorithm runs, then
// turn them into carry-over steps (only what changed, `null` removes, `mark`/`active`/`deps` restated).

const isPlain = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const ONE_STEP = ["mark", "active", "deps"];

// What changed from a (full) to b (full): plain objects recurse, arrays/scalars replace, null removes.
function diff(a, b) {
  const out = {};
  for (const k of Object.keys(a)) if (!(k in b)) out[k] = null;
  for (const [k, v] of Object.entries(b)) {
    if (isPlain(v) && isPlain(a[k])) {
      const d = diff(a[k], v);
      if (Object.keys(d).length) out[k] = d;
    } else if (JSON.stringify(v) !== JSON.stringify(a[k])) out[k] = v;
  }
  return out;
}

export function toSteps(snaps) {
  let prev = {};
  return snaps.map(({ label, line, note, state }) => {
    const carried = Object.fromEntries(Object.entries(state).filter(([k]) => !ONE_STEP.includes(k)));
    const d = diff(prev, carried);
    for (const k of ONE_STEP) if (state[k] !== undefined) d[k] = state[k];
    prev = carried;
    const step = { label, line };
    if (note) step.note = note;
    step.state = d;
    return step;
  });
}

const clone = (v) => JSON.parse(JSON.stringify(v));

export function recorder() {
  const snaps = [];
  return { snaps, snap: (label, line, state, note) => snaps.push({ label, line, note, state: clone(state) }) };
}

// One step per line, so the pasted fence stays readable.
export function fence(spec) {
  const steps = spec.steps.map((s) => "    " + JSON.stringify(s)).join(",\n");
  const graph = spec.graph ? "  \"graph\": " + JSON.stringify(spec.graph) + ",\n" : "";
  return "```json\n{ \"code\": " + JSON.stringify(spec.code) + ",\n" + graph + "  \"steps\": [\n" + steps + "\n  ] }\n```";
}

