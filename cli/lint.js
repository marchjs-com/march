// The source rules of `march check`: lint (M41xx), accessibility (M42xx) and CSP (M43xx) on an app's .tsx / .jsx / .ts /
// .js / .css files and its index.html. Each finding is { code, offset, end, message, edits? }; edits (when a fix is
// mechanical: `march fix` applies them) are { start, end, text } on the same file. A small tag scanner reads JSX: no
// full parse, so a rule only fires on the tags and attributes it names.
//   // march-ignore M4101            on the line or the line above: that finding is skipped (several codes: M4101 M4203)
//   // march-ignore-file M4101       anywhere in the file: every finding with that code in the file

/** The text with comments blanked (same length and line breaks), strings and JSX text left as they are. */
export function maskComments(text) {
  let out = "", i = 0, q = null;
  while (i < text.length) {
    const c = text[i], n = text[i + 1];
    if (q) { out += c; if (c === "\\") { out += n ?? ""; i += 2; continue; } if (c === q || (c === "\n" && q !== "`")) q = null; i++; continue; }
    if (c === "/" && n === "/" && !/[:]$/.test(out)) { const e = text.indexOf("\n", i); const end = e < 0 ? text.length : e; out += " ".repeat(end - i); i = end; continue; }
    if (c === "/" && n === "*") { const e = text.indexOf("*/", i + 2); const end = e < 0 ? text.length : e + 2; out += text.slice(i, end).replace(/[^\n]/g, " "); i = end; continue; }
    if ((c === '"' || c === "'" || c === "`") && !/[\w)]\s*$/.test(out.slice(-3)) && !inJsxText(out)) q = c;
    out += c; i++;
  }
  return out;
}
// an apostrophe in JSX text ("don't") is not a string: the last tag-ish thing before it is an opened, unclosed tag
const inJsxText = (s) => { const lt = s.lastIndexOf("<"), gt = s.lastIndexOf(">"); return gt > lt && /<[A-Za-z][^<>]*>[^<>{}]*$/.test(s.slice(Math.max(0, lt - 200))); };

/** From `i` (a `{`): the index after its matching `}` (strings and template literals inside are skipped). */
function skipBraces(s, i) {
  let depth = 0;
  for (; i < s.length; i++) {
    const c = s[i];
    if (c === '"' || c === "'" || c === "`") { const q = c; for (i++; i < s.length && s[i] !== q; i++) if (s[i] === "\\") i++; continue; }
    if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return i + 1;
  }
  return s.length;
}

/**
 * Opening JSX tags: { name, start, end (after > or />), selfClosing, attrs: [{ name, kind: "string" | "expr" | "bool" |
 * "spread", value, start, end, valueStart, valueEnd }] }. `s` has its comments masked.
 */
export function scanTags(s) {
  const tags = [];
  const re = /<([A-Za-z][\w.]*(?::[\w-]+)?)(?=[\s/>])/g;
  let m;
  while ((m = re.exec(s))) {
    const before = s.slice(Math.max(0, m.index - 12), m.index).replace(/\s+$/, "");
    // after text on the same line (`<p>Rating <img …/>`): a lowercase tag with a space before it (a comparison is
    // written `a < b`, a generic `Array<T>`); otherwise only where an expression or a child can start
    const afterText = /\s/.test(s[m.index - 1] ?? "") && /^[a-z]/.test(m[1]) && /[\w.,!?)]$/.test(before) && !/\breturn$/.test(before);
    if (before && !afterText && !/(?:[([{},;=>?:&|!]|\breturn|^)$/.test(before)) continue;
    const tag = { name: m[1], start: m.index, end: -1, selfClosing: false, attrs: [] };
    let i = m.index + m[0].length;
    for (;;) {
      while (/\s/.test(s[i] ?? "")) i++;
      if (i >= s.length) break;
      if (s[i] === ">") { tag.end = i + 1; break; }
      if (s[i] === "/" && s[i + 1] === ">") { tag.end = i + 2; tag.selfClosing = true; break; }
      if (s[i] === "{") { const e = skipBraces(s, i); tag.attrs.push({ name: "...", kind: "spread", value: s.slice(i, e), start: i, end: e }); i = e; continue; }
      const a = /^[^\s=>/{}"']+/.exec(s.slice(i, i + 200));
      if (!a) break;
      const attr = { name: a[0], kind: "bool", value: "", start: i, end: i + a[0].length };
      i += a[0].length;
      if (s[i] === "=") {
        const v = i + 1;
        if (s[v] === '"' || s[v] === "'") { const e = s.indexOf(s[v], v + 1); attr.kind = "string"; attr.valueStart = v + 1; attr.valueEnd = e; attr.value = s.slice(v + 1, e); i = e + 1; }
        else if (s[v] === "{") { const e = skipBraces(s, v); attr.kind = "expr"; attr.valueStart = v + 1; attr.valueEnd = e - 1; attr.value = s.slice(v + 1, e - 1); i = e; }
        else break;
        attr.end = i;
      }
      tag.attrs.push(attr);
    }
    if (tag.end > 0) { tags.push(tag); re.lastIndex = tag.end; }
  }
  return tags;
}

const attr = (t, n) => t.attrs.find((a) => a.name === n);
const hasSpread = (t) => t.attrs.some((a) => a.kind === "spread");
const camel = (p) => (p.startsWith("--") ? p : p.replace(/-([a-z])/g, (_, c) => c.toUpperCase()));

/** `color: red; font-size: 2px` → `{ color: "red", fontSize: "2px" }` (null when a declaration cannot be read). */
export function styleObject(css) {
  const parts = css.split(";").map((d) => d.trim()).filter(Boolean);
  const out = [];
  for (const d of parts) {
    const k = d.indexOf(":");
    if (k <= 0) return null;
    const prop = d.slice(0, k).trim(), value = d.slice(k + 1).trim();
    if (!/^-{0,2}[a-zA-Z][\w-]*$/.test(prop) || !value) return null;
    const key = camel(prop);
    out.push(`${/^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key)}: ${JSON.stringify(value)}`);
  }
  return out.length ? `{ ${out.join(", ")} }` : null;
}

// raw elements that have a March component (prefer the component: theme, keyboard, motion and a11y come with it)
const TWINS = { button: "Button", select: "Select", textarea: "TextArea", progress: "Progress", dialog: "Dialog", pre: "CodeView" };
const INPUT_TWINS = { checkbox: "Checkbox", radio: "RadioGroup", range: "Slider" };
const STATIC = new Set(["div", "span", "li", "p", "section", "article", "td", "tr", "img", "label", "header", "footer", "main", "ul", "ol"]);

/** Findings of one file. `kind`: "jsx" (.tsx / .jsx), "js" (.ts / .js), "css", "html". */
export function lintSource(text, kind) {
  const out = [];
  const add = (code, start, end, message, edits) => out.push({ code, offset: start, end, message, ...(edits ? { edits } : {}) });
  const s = kind === "css" ? text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " ")) : kind === "html" ? text.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, " ")) : maskComments(text);
  const each = (re, fn) => { for (const m of s.matchAll(re)) fn(m); };
  if (kind === "css") {
    each(/@keyframes\s+([\w-]+)/g, (m) => add("M4103", m.index, m.index + m[0].length, `@keyframes ${m[1]}: animations belong to the motion engine`));
    return out;
  }
  if (kind === "html") {
    for (const m of s.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      if (/\bsrc\s*=/.test(m[1]) || /type\s*=\s*["'](application\/(ld\+)?json|importmap)["']/i.test(m[1]) || !m[2].trim()) continue;
      add("M4305", m.index, m.index + m[0].length, "inline <script> in index.html");
    }
    each(/\s(on[a-z]+)\s*=\s*["']/gi, (m) => add("M4304", m.index + 1, m.index + m[0].length, `inline handler ${m[1]}="…"`));
    each(/\sstyle\s*=\s*["']/gi, (m) => add("M4301", m.index + 1, m.index + m[0].length, 'style="…" attribute in index.html'));
    return out;
  }
  // code rules (every script)
  each(/\.(innerHTML|outerHTML)\s*[+]?=(?!=)|\.insertAdjacentHTML\s*\(|\bdocument\.write(?:ln)?\s*\(/g, (m) => add("M4302", m.index, m.index + m[0].length, `${m[1] ?? m[0].replace(/[\s(.]/g, "")}: HTML from a string`));
  each(/\beval\s*\(|\bnew\s+Function\s*\(|\b(setTimeout|setInterval)\s*\(\s*["'`]/g, (m) => add("M4303", m.index, m.index + m[0].length, `${m[0].replace(/\s*\(.*$/, "")}: code from a string`));
  each(/\brequestAnimationFrame\s*\(/g, (m) => add("M4102", m.index, m.index + m[0].length, "a private requestAnimationFrame loop"));
  if (kind !== "jsx") return out;
  each(/\bdocument\.(querySelector(?:All)?|getElementById|getElementsBy\w+)\s*\(/g, (m) => add("M4104", m.index, m.index + m[0].length, `document.${m[1]}() inside a component`));
  for (const t of scanTags(s)) {
    const lower = /^[a-z]/.test(t.name) && !t.name.includes(":");
    const spread = hasSpread(t);
    const style = attr(t, "style");
    if (style?.kind === "string") {
      const obj = styleObject(style.value);
      add("M4301", style.start, style.end, `style="${style.value.slice(0, 40)}" (a string style)`, obj ? [{ start: style.start, end: style.end, text: `style={${obj}}` }] : undefined);
    }
    for (const a of t.attrs) {
      if (lower && /^on[a-z]+$/.test(a.name) && a.kind === "string") add("M4304", a.start, a.end, `inline handler ${a.name}="…"`);
      if ((a.name === "href" || a.name === "src" || a.name === "action") && a.kind === "string" && /^\s*javascript:/i.test(a.value)) add("M4306", a.start, a.end, `${a.name}="javascript:…"`);
      if (a.name === "tabindex" || a.name === "tabIndex") { const n = Number(a.kind === "string" ? a.value : a.value.trim()); if (n > 0) add("M4204", a.start, a.end, `tabindex="${n}"`); }
    }
    if (!lower) {
      if (t.name === "IconButton" && !spread && !attr(t, "label") && !attr(t, "aria-label")) add("M4207", t.start, t.end, "<IconButton> without a label");
      if (t.name === "Image" && !spread && !attr(t, "alt")) add("M4201", t.start, t.end, "<Image> without alt");
      continue;
    }
    if (t.name === "img" && !spread && !attr(t, "alt")) add("M4201", t.start, t.end, "<img> without alt");
    if (t.name === "a" && !spread && !attr(t, "href")) add("M4206", t.start, t.end, "<a> without href");
    const click = t.attrs.find((a) => /^on:click(\|.*)?$|^onClick$/.test(a.name));
    if (click && STATIC.has(t.name) && !attr(t, "role") && !spread) add("M4203", t.start, t.end, `on:click on a <${t.name}> (not focusable, no keyboard)`);
    if ((t.name === "input" || t.name === "textarea" || t.name === "select") && !spread && !["aria-label", "aria-labelledby", "id", "title"].some((n) => attr(t, n))) {
      const type = attr(t, "type")?.value;
      if (type !== "hidden" && type !== "submit" && type !== "button" && !/<label\b(?![\s\S]*<\/label>)[\s\S]*$/.test(s.slice(Math.max(0, t.start - 300), t.start))) add("M4205", t.start, t.end, `<${t.name}> without a label`);
    }
    if (t.name === "button" && !spread && !t.selfClosing && !["aria-label", "aria-labelledby", "title"].some((n) => attr(t, n))) {
      const close = s.indexOf("</button>", t.end);
      const inner = close > 0 ? s.slice(t.end, close) : "";
      if (inner && !/\{/.test(inner) && !inner.replace(/<[^>]*>/g, "").trim()) add("M4202", t.start, t.end, "<button> with no text and no aria-label");
    }
    const twin = t.name === "input" ? INPUT_TWINS[attr(t, "type")?.value ?? ""] : TWINS[t.name];
    if (twin) add("M4101", t.start, t.start + t.name.length + 1, `<${t.name}${t.name === "input" ? ` type="${attr(t, "type").value}"` : ""}>: March has <${twin}>`);
  }
  return out;
}

/** Drops findings silenced by `march-ignore` comments. */
export function applyIgnores(text, findings, lineOf) {
  const file = new Set([...text.matchAll(/march-ignore-file((?:\s+M\d{4})+)/g)].flatMap((m) => m[1].trim().split(/\s+/)));
  const lines = text.split("\n");
  const ignored = (code, line) => [line, line - 1].some((l) => { const t = lines[l - 1] ?? ""; const m = /march-ignore(?!-file)((?:\s+M\d{4})*)/.exec(t); return m && (!m[1].trim() || m[1].includes(code)); });
  return findings.filter((f) => !file.has(f.code) && !ignored(f.code, lineOf(f.offset).line));
}

/** offset → { line, column } (1-based) for a text. */
export function lineIndex(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === "\n") starts.push(i + 1);
  return (off) => { let lo = 0, hi = starts.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= off) lo = mid; else hi = mid - 1; } return { line: lo + 1, column: off - starts[lo] + 1 }; };
}
