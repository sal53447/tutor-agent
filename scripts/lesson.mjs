// Runs all four gates for one lesson and prints one line per gate:
//   build → validate <its html> → snippets <id> → smoke <id>
// A failed gate's captured output is printed below the summary; a passing gate prints nothing more.
// If build fails, nothing else runs. Exit 0 all pass, 1 any gate failed, 2 usage error.
//
//   npm run lesson -- d1b
//   CHROME=<path> npm run lesson -- d1b      where Google Chrome isn't installed (smoke needs it)

import { spawnSync } from "node:child_process";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { formatReport, resolveLesson, summarize } from "./lib/lesson-gates.mjs";

const root = path.resolve(import.meta.dirname, "..");
const { allLessons } = await import(pathToFileURL(path.join(root, "assets", "manifest.js")));

const lesson = resolveLesson(process.argv.slice(2), allLessons());
if (!lesson.ok) {
  console.error(lesson.message);
  process.exit(2);
}

const gates = [
  ["build", ["build.mjs"]],
  ["validate", ["validate.mjs", "--json", lesson.html]],
  ["snippets", ["run-snippets.mjs", "--json", lesson.id]],
  ["smoke", ["smoke.mjs", lesson.id]],
];

const results = [];
const outputs = new Map();
for (const [gate, [script, ...args]] of gates) {
  const t0 = performance.now();
  const p = spawnSync(process.execPath, [path.join(root, "scripts", script), ...args], {
    cwd: root, encoding: "utf8", env: process.env, maxBuffer: 64 * 1024 * 1024,
  });
  const r = { code: p.status ?? 1, stdout: p.stdout ?? "", stderr: (p.stderr ?? "") + (p.error ? String(p.error) : ""), ms: performance.now() - t0 };
  const s = summarize(gate, r);
  results.push(s);
  if (!s.ok) outputs.set(gate, (r.stdout + r.stderr).trimEnd());
  if (gate === "build" && !s.ok) break;
}

console.log(formatReport(results, outputs));
process.exit(results.every(s => s.ok) ? 0 : 1);
