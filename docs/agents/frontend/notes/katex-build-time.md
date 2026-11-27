summary: KaTeX renders at build time inside a marked extension; the browser needs only katex.min.css (3.5 KB gzip) plus the woff2 fonts it uses, and no JS.

- Card #3 PoC (`~/lab/tutor-agent/3/poc-all.diff`): `$…$` inline (Pandoc rule: no space inside the delimiters, no digit after the closing `$`, so "$5 and $10" stays text) and `$$…$$` display, as `marked` extensions.
- `throwOnError` + `strict: "error"` turns a TeX typo into a build error; marked appends "Please report this to markedjs", so strip it.
- Emit the katex `<link>` only on pages with math → other pages stay byte-identical.
- Weight: display formula ~5.8 KB HTML with MathML, inline ~1.8 KB. 20 woff2 = 254 KB total; a typical page loads 4 (52 KB).
