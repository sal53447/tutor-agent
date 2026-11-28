// Small shared UI helpers: element builder, toast, theme toggle, HTML escaping.

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "dataset") Object.assign(el.dataset, v);
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "html") el.innerHTML = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  }
  return el;
}

export function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function toast(msg) {
  let t = document.getElementById("toast");
  if (!t) { t = h("div", { id: "toast", class: "toast" }); document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t._hideTimer);
  t._hideTimer = setTimeout(() => t.classList.remove("show"), 1500);
}

const KATEX_HREF = "/assets/vendor/katex/katex.min.css";

/** Adds the KaTeX stylesheet link unless the page already has it (review.html is generated without it). */
export function ensureKatexCss(doc = document) {
  if ([...doc.querySelectorAll('link[rel="stylesheet"]')].some(l => l.getAttribute("href") === KATEX_HREF)) return;
  const link = doc.createElement("link");
  link.rel = "stylesheet";
  link.href = KATEX_HREF;
  doc.head.appendChild(link);
}

const THEME_KEY = "curriculum-theme";

function savedTheme() {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === "light" || t === "dark" ? t : null;
  } catch { return null; }
}

/** The theme in effect: the explicit data-theme, else the OS preference. */
export function effectiveTheme() {
  const set = document.documentElement.dataset.theme;
  if (set === "light" || set === "dark") return set;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Sets data-theme only when a theme is given or saved; otherwise removes it (OS preference decides). */
export function applyTheme(theme) {
  const t = theme || savedTheme();
  if (t) document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
  return t || effectiveTheme();
}

export function toggleTheme() {
  const next = effectiveTheme() === "light" ? "dark" : "light";
  try { localStorage.setItem(THEME_KEY, next); } catch { /* private mode */ }
  return applyTheme(next);
}

export function themeButton() {
  const btn = h("button", { class: "theme-toggle", title: "Toggle light / dark", type: "button" }, "Theme");
  btn.addEventListener("click", () => { toggleTheme(); });
  return btn;
}

/** Read a block's `<script type="application/json">` payload. */
export function blockJSON(block) {
  const s = block.querySelector(':scope > script[type="application/json"]');
  if (!s) return null;
  try { return JSON.parse(s.textContent); }
  catch (e) { console.error("Bad JSON in block", block.id, e); return null; }
}

/** Text content of the block's starter `<pre><code>` (HTML-unescaped by the DOM). */
export function blockCode(block) {
  const code = block.querySelector(":scope > pre > code");
  return code ? code.textContent.replace(/\n$/, "") : "";
}

export function langFromClass(codeEl) {
  const m = /language-(\w+)/.exec(codeEl?.className || "");
  return m ? m[1] : "javascript";
}

// Inline stroke icons for widget buttons (decorative: the button's text or aria-label names it).
const ICONS = {
  back: "M15 6l-6 6 6 6",
  next: "M9 6l6 6-6 6",
  play: "M7 5l12 7-12 7z",
  pause: "M9 5v14M15 5v14",
  restart: "M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5",
};
export function icon(name) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  for (const [k, v] of Object.entries({ class: "icon", viewBox: "0 0 24 24", width: 18, height: 18, fill: "none", stroke: "currentColor",
    "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false" })) svg.setAttribute(k, v);
  const path = document.createElementNS(NS, "path");
  path.setAttribute("d", ICONS[name]);
  svg.appendChild(path);
  return svg;
}

/** The chip slot on a block's label row (built by build.mjs); created if the block has no label row. */
export function blockChips(block) {
  return block.querySelector(":scope > .block-label .block-chips")
    || block.insertBefore(h("div", { class: "block-label" }, h("span", { class: "block-chips" })), block.firstChild).firstChild;
}
