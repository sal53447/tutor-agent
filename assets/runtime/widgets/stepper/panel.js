// Side panel shared by the tree/graph/grid kinds: named lists (queue, stack, visited...) and a vars line.
// panelModel is pure; renderPanel builds the HTML (h is imported lazily-safe: ui.js has no top-level DOM use).
import { h } from "../../ui.js";

const fmtVars = (vars) => Object.entries(vars || {})
  .map(([k, v]) => `${k} = ${typeof v === "string" ? v : JSON.stringify(v)}`).join("    ");

export function panelModel(state, prev) {
  const lists = Object.entries(state.lists || {}).map(([name, arr]) => {
    const left = new Map();
    for (const t of (prev?.lists?.[name] || [])) left.set(String(t), (left.get(String(t)) || 0) + 1);
    const items = (arr || []).map((v) => {
      const text = String(v), n = left.get(text) || 0;
      if (n > 0) { left.set(text, n - 1); return { text, isNew: false }; }
      return { text, isNew: true };
    });
    return { name, items };
  });
  const line = fmtVars(state.vars);
  return { lists, vars: line || null, varsChanged: !!line && line !== fmtVars(prev?.vars) };
}

export function renderPanel(state, prev) {
  const m = panelModel(state, prev);
  if (!m.lists.length && m.vars == null) return null;
  const panel = h("div", { class: "st-panel" });
  for (const l of m.lists) {
    panel.appendChild(h("div", { class: "st-list" },
      h("span", { class: "st-list-name" }, l.name),
      ...(l.items.length
        ? l.items.map(it => h("span", { class: "st-chip" + (it.isNew ? " new" : "") }, it.text))
        : [h("span", { class: "st-empty" }, "empty")])));
  }
  if (m.vars != null) panel.appendChild(h("div", { class: "st-vars" + (m.varsChanged ? " new" : "") }, m.vars));
  return panel;
}
