// HTML escaping for the string-built pages (lesson pages in build.mjs, portal pages in portal.mjs).
export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const escAttr = (s) => esc(s).replace(/"/g, "&quot;");
/** JSON for a <script type="application/json"> body: `</` is escaped so the payload can't close the tag. */
export const jsonScript = (o, indent) => JSON.stringify(o, null, indent).replace(/<\//g, "<\\/");
