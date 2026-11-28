// Pure progress statistics for the portal pages. No DOM, no clock unless `at` is omitted.
import { lessonStatus } from "./progress.js";

const lessonOf = id => String(id).split("-")[0];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);

export function lessonState(p, L) {
  const ids = L.exercises.map(e => e.id);
  const st = lessonStatus(p, L.id, ids);
  const prefix = L.id + "-";
  let last = p.lessons[L.id]?.opened || null;
  for (const [k, b] of Object.entries(p.blocks)) {
    if (k.startsWith(prefix) && b.lastSeen && (!last || b.lastSeen > last)) last = b.lastSeen;
  }
  const state = st.complete ? "done" : st.read ? "read" : st.started ? "started" : "new";
  return { state, passed: st.passed, total: st.total, lastActive: last };
}

// Card keys that exist in the curriculum. Orphans (a removed recall block or card) are ignored, since
// review never shows them. PortalData without `cardKeys` falls back to matching the lesson id.
const knownCards = (p, data) => Object.keys(p.cards).filter(id => {
  const L = data.lessons[lessonOf(id)];
  return L && (!Array.isArray(L.cardKeys) || L.cardKeys.includes(id));
});

export function dueCards(p, data, at = new Date()) {
  return knownCards(p, data).filter(id => p.cards[id].due && new Date(p.cards[id].due) <= at);
}

export function courseStats(p, data, slug, at = new Date()) {
  const ids = data.courses[slug].lessons;
  let lessonsDone = 0, exercisesPassed = 0, exercises = 0;
  for (const id of ids) {
    const s = lessonState(p, data.lessons[id]);
    if (s.state === "done") lessonsDone++;
    exercisesPassed += s.passed;
    exercises += s.total;
  }
  const set = new Set(ids);
  const due = dueCards(p, data, at).filter(c => set.has(lessonOf(c))).length;
  return { lessonsDone, lessons: ids.length, exercisesPassed, exercises, due };
}

export function continueTarget(p, data) {
  let best = null, bestAt = null, firstOpen = null, anyActivity = false;
  for (const id of data.order) {
    const s = lessonState(p, data.lessons[id]);
    if (s.lastActive) anyActivity = true;
    if (s.state === "done") continue;
    if (!firstOpen) firstOpen = id;
    if (s.lastActive && (!bestAt || s.lastActive > bestAt)) { best = id; bestAt = s.lastActive; }
  }
  if (!firstOpen) return null;
  const id = best || firstOpen;
  const at = p.lessons[id]?.at;
  return { id, fresh: !anyActivity, at: at && data.lessons[id].outline?.some(o => o.id === at) ? at : null };
}

export function newCards(p, data) {
  const total = Object.values(data.lessons).reduce((n, L) => n + L.cards, 0);
  return Math.max(0, total - knownCards(p, data).length);
}

export function recentExercises(p, data, limit = 10) {
  const kinds = new Map();
  for (const L of Object.values(data.lessons)) for (const e of L.exercises) kinds.set(e.id, { lessonId: L.id, kind: e.kind });
  return Object.entries(p.blocks)
    .filter(([id]) => kinds.has(id))
    .map(([blockId, b]) => ({ blockId, ...kinds.get(blockId), passed: !!b.passed, attempts: b.attempts, lastSeen: b.lastSeen }))
    .sort((a, b) => (b.lastSeen || "").localeCompare(a.lastSeen || ""))
    .slice(0, limit);
}

export function reviewHealth(p, data, at = new Date()) {
  const ids = knownCards(p, data);
  const good = ids.filter(id => p.cards[id].lastGrade === "good").length;
  return { inRotation: ids.length, dueNow: dueCards(p, data, at).length, lastGood: ids.length ? good / ids.length : null };
}

const dayKey = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export function relativeDay(iso, at = new Date()) {
  const d = new Date(iso);
  const diff = Math.round((dayKey(at) - dayKey(d)) / 86400000);
  if (diff === 0) return "today";
  if (diff === 1) return "yesterday";
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
