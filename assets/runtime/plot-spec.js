// Plot spec checks and compilation. Pure: no DOM, no node imports, so the
// build (node) and the plot widget (browser) share one definition.
// A plot spec is code: fn/expr run through new Function. Keep them to expressions.

export const PLOT_KEYS = ["x", "y", "points", "fns", "params", "residuals", "readouts"];

const NAME = /^[A-Za-z_$][\w$]*$/;
const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const isRange = (r) => Array.isArray(r) && r.length === 2 && isNum(r[0]) && isNum(r[1]) && r[0] < r[1];

export function plotSpecErrors(spec) {
  const errs = [];
  if (spec === null || typeof spec !== "object" || Array.isArray(spec)) return ["spec must be an object"];
  for (const k of Object.keys(spec)) {
    if (!PLOT_KEYS.includes(k)) errs.push(`unknown key "${k}" (allowed: ${PLOT_KEYS.join(", ")})`);
  }
  for (const k of ["x", "y"]) {
    if (!isRange(spec[k])) errs.push(`"${k}" must be [min, max] with min < max`);
  }
  const has = (k) => spec[k] !== undefined;
  if (has("points")) {
    const p = spec.points;
    if (!Array.isArray(p) || !p.every((q) => Array.isArray(q) && q.length === 2 && isNum(q[0]) && isNum(q[1]))) {
      errs.push(`"points" must be a list of [x, y] numbers`);
    }
  }
  if (has("fns")) {
    const f = spec.fns;
    if (!Array.isArray(f) || !f.every((o) => o && typeof o === "object" && typeof o.fn === "string")) {
      errs.push(`"fns" must be a list of { "fn": "<expression>" }`);
    }
  }
  if (!has("points") && !has("fns")) errs.push(`the plot draws nothing: give "points" or "fns"`);
  if (has("params")) {
    const p = spec.params;
    if (p === null || typeof p !== "object" || Array.isArray(p)) errs.push(`"params" must be an object of name: { min, max, step, value }`);
    else {
      for (const [n, d] of Object.entries(p)) {
        if (!NAME.test(n) || n === "x" || n === "points") { errs.push(`"${n}" is not a valid param name (a JS identifier, not x or points)`); continue; }
        if (!d || !isNum(d.min) || !isNum(d.max) || !isNum(d.step) || !isNum(d.value)) { errs.push(`param "${n}" needs numeric min, max, step, value`); continue; }
        if (d.step <= 0) errs.push(`param "${n}": step must be > 0`);
        if (!(d.min <= d.value && d.value <= d.max)) errs.push(`param "${n}": value must be within [min, max]`);
      }
    }
  }
  if (has("residuals")) {
    if (typeof spec.residuals !== "boolean") errs.push(`"residuals" must be true or false`);
    else if (spec.residuals && !(Array.isArray(spec.fns) && spec.fns.length && Array.isArray(spec.points))) errs.push(`"residuals" needs both "points" and "fns"`);
  }
  if (has("readouts")) {
    const r = spec.readouts;
    if (!Array.isArray(r) || !r.every((o) => o && typeof o === "object" && typeof o.label === "string" && typeof o.expr === "string")) {
      errs.push(`"readouts" must be a list of { "label", "expr" }`);
    }
  }
  return errs;
}

export function compilePlot(spec) {
  const names = Object.keys(spec.params ?? {});
  const make = (args, code, src) => {
    try { return new Function(...args, `return (${code});`); }
    catch (e) { throw new SyntaxError(`"${src}": ${e.message}`); }
  };
  const fns = (spec.fns ?? []).map((o) => {
    const f = make(["x", ...names], o.fn, o.fn);
    return (x, vals) => f(x, ...vals);
  });
  const points = spec.points ?? [];
  const readouts = (spec.readouts ?? []).map((o) => {
    const f = make(["points", ...names], o.expr, o.expr);
    return { label: o.label, f: (vals) => f(points, ...vals) };
  });
  return { names, fns, readouts };
}

export function plotEvalErrors(spec, compiled) {
  const errs = [];
  const vals = compiled.names.map((n) => spec.params[n].value);
  const [lo, hi] = spec.x;
  (spec.fns ?? []).forEach((o, i) => {
    let finite = 0;
    for (let k = 0; k < 9; k++) {
      const x = lo + ((hi - lo) * k) / 8;
      try { if (Number.isFinite(compiled.fns[i](x, vals))) finite++; }
      catch (e) { errs.push(`fns[${i}] "${o.fn}": ${e.message}`); return; }
    }
    if (!finite) errs.push(`fns[${i}] "${o.fn}": never finite on the x range`);
  });
  compiled.readouts.forEach((r, i) => {
    try {
      if (!Number.isFinite(r.f(vals))) errs.push(`readouts[${i}] "${r.label}": not a finite number`);
    } catch (e) { errs.push(`readouts[${i}] "${r.label}": ${e.message}`); }
  });
  return errs;
}

export function formatReadout(n) {
  const s = n.toFixed(3).replace(/\.?0+$/, "");
  return s === "-0" ? "0" : s; // -0.0001 rounds to "-0"
}
