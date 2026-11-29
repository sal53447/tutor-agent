const SVG = "http://www.w3.org/2000/svg";
export function s(tag, attrs = {}, ...children) {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, v);
  for (const c of children.flat()) if (c != null) el.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  return el;
}
export function text(x, y, str, cls = "", anchor = "start") {
  return s("text", { x, y, class: "st-text " + cls, "text-anchor": anchor, "dominant-baseline": "middle" }, str);
}
export function box(x, y, w, hh, label, cls = "") {
  return s("g", { class: "st-box " + cls },
    s("rect", { x, y, width: w, height: hh, rx: 6 }),
    text(x + w / 2, y + hh / 2, label, "", "middle"));
}

export function sameSet(prev, cur) { return JSON.stringify(prev) === JSON.stringify(cur); }
