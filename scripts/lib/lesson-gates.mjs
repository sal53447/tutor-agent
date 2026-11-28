// Pure helpers for scripts/lesson.mjs: check the lesson id, turn one gate's captured run into a
// summary line, and lay out the report. No fs or process access, so they test without Chrome.

const USAGE = "usage: npm run lesson -- <id>";

export function resolveLesson(args, lessons) {
  const ids = args.filter(a => !a.startsWith("--"));
  if (ids.length !== 1) return { ok: false, message: USAGE };
  const lesson = lessons.find(l => l.id === ids[0]);
  if (!lesson) return { ok: false, message: `unknown lesson id: ${ids[0]} (known: ${lessons.map(l => l.id).join(", ")})` };
  return { ok: true, id: lesson.id, html: lesson.path.replace(/^\//, "") };
}

function json(stdout) {
  try { return JSON.parse(stdout); } catch { return null; }
}

function detailOf(gate, r) {
  if (gate === "build") return "";
  if (gate === "smoke") {
    const failed = r.stdout.match(/(\d+) failures/);
    if (failed) return `${failed[1]} failures`;
    return r.code === 0 ? "ok" : `exit ${r.code}`;
  }
  const data = json(r.stdout);
  if (gate === "validate" && Array.isArray(data?.errors) && Array.isArray(data?.warnings)) {
    return `${data.errors.length} errors, ${data.warnings.length} warnings`;
  }
  if (gate === "snippets" && Array.isArray(data?.results)) {
    const count = s => data.results.filter(x => x.status === s).length;
    const pass = count("pass"), skip = count("skip");
    return `${pass}/${pass + count("fail")}${skip ? `, ${skip} skipped` : ""}`;
  }
  return `exit ${r.code}`;
}

export function summarize(gate, r) {
  return { gate, ok: r.code === 0, detail: detailOf(gate, r), ms: r.ms };
}

export function formatReport(results, outputs) {
  const lines = results.map(s =>
    [s.gate.padEnd(9) + (s.ok ? "✓" : "✗"), s.detail, `${(s.ms / 1000).toFixed(1)}s`].filter(Boolean).join("  "));
  for (const s of results) if (!s.ok) lines.push(`--- ${s.gate} output ---`, outputs.get(s.gate) ?? "");
  return lines.join("\n");
}
