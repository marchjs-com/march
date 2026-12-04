// Shared by the converters: notes, March imports, attribute names, event types, style values.
import { ruleById } from "./rules.js";

/** @typedef {{ line: number | null, rule: string, message: string }} Note */

export class Notes {
  constructor(sf, ts, lineOffset = 0) { this.sf = sf; this.ts = ts; this.list = []; this.applied = new Set(); this.lineOffset = lineOffset; }
  /** A rule was applied (no note: the conversion is certain). */
  rule(id) { if (!ruleById.has(id)) throw new Error(`march convert: unknown rule ${id}`); this.applied.add(id); }
  /** A note for a human: something converted with doubt or not converted. */
  add(node, id, message) {
    this.rule(id);
    const line = typeof node === "number" ? node : node && this.sf ? this.sf.getLineAndCharacterOfPosition(node.getStart(this.sf)).line + 1 + this.lineOffset : null;
    if (!this.list.some((n) => n.line === line && n.message === message)) this.list.push({ line, rule: id, message });
  }
  rules() { return [...this.applied].sort(); }
}

/** The March imports a converted file needs: module → Map<name, local alias>. */
export class Imports {
  constructor() { this.map = new Map(); }
  add(from, name, as = name) {
    if (!this.map.has(from)) this.map.set(from, new Map());
    this.map.get(from).set(name, as);
  }
  has(from, name) { return !!this.map.get(from)?.has(name); }
  text() {
    const order = ["march", "march/router", "march/data", "march/store", "march/dom/sanitize"];
    const mods = [...this.map.keys()].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
    return mods.map((m) => `import { ${[...this.map.get(m)].sort(([a], [b]) => a.localeCompare(b)).map(([n, as]) => (n === as ? n : `${n} as ${as}`)).join(", ")} } from "${m}";`).join("\n");
  }
}

/** React's camelCase DOM attributes → the HTML names March sets. */
export const ATTR_CASE = {
  tabIndex: "tabindex", readOnly: "readonly", autoFocus: "autofocus", autoComplete: "autocomplete", autoPlay: "autoplay",
  maxLength: "maxlength", minLength: "minlength", colSpan: "colspan", rowSpan: "rowspan", spellCheck: "spellcheck",
  contentEditable: "contenteditable", crossOrigin: "crossorigin", srcSet: "srcset", encType: "enctype",
  noValidate: "novalidate", playsInline: "playsinline", enterKeyHint: "enterkeyhint", inputMode: "inputmode",
  accessKey: "accesskey", dateTime: "datetime", formAction: "formaction", formNoValidate: "formnovalidate",
  allowFullScreen: "allowfullscreen", referrerPolicy: "referrerpolicy", useMap: "usemap", cellPadding: "cellpadding",
  cellSpacing: "cellspacing", charSet: "charset", hrefLang: "hreflang", httpEquiv: "http-equiv", acceptCharset: "accept-charset",
  frameBorder: "frameborder", marginHeight: "marginheight", marginWidth: "marginwidth", fetchPriority: "fetchpriority",
};
/** React's camelCase SVG attributes → their SVG names. */
export const SVG_ATTR_CASE = {
  strokeWidth: "stroke-width", strokeLinecap: "stroke-linecap", strokeLinejoin: "stroke-linejoin", strokeDasharray: "stroke-dasharray",
  strokeDashoffset: "stroke-dashoffset", strokeOpacity: "stroke-opacity", strokeMiterlimit: "stroke-miterlimit", fillOpacity: "fill-opacity",
  fillRule: "fill-rule", clipRule: "clip-rule", clipPath: "clip-path", stopColor: "stop-color", stopOpacity: "stop-opacity",
  fontFamily: "font-family", fontSize: "font-size", fontWeight: "font-weight", textAnchor: "text-anchor", dominantBaseline: "dominant-baseline",
  xlinkHref: "href", xmlnsXlink: "xmlns:xlink", markerEnd: "marker-end", markerStart: "marker-start", markerMid: "marker-mid",
  vectorEffect: "vector-effect", shapeRendering: "shape-rendering", colorInterpolationFilters: "color-interpolation-filters",
  floodColor: "flood-color", floodOpacity: "flood-opacity", letterSpacing: "letter-spacing", paintOrder: "paint-order",
};

const EVENT_TYPES = [
  [/^(click|dblclick|mousedown|mouseup|mousemove|mouseenter|mouseleave|mouseover|mouseout|contextmenu|auxclick)$/, "MouseEvent"],
  [/^(keydown|keyup|keypress)$/, "KeyboardEvent"],
  [/^(focus|blur|focusin|focusout)$/, "FocusEvent"],
  [/^submit$/, "SubmitEvent"],
  [/^pointer/, "PointerEvent"],
  [/^wheel$/, "WheelEvent"],
  [/^drag|^drop$/, "DragEvent"],
  [/^touch/, "TouchEvent"],
  [/^(copy|cut|paste)$/, "ClipboardEvent"],
  [/^animation/, "AnimationEvent"],
  [/^transition/, "TransitionEvent"],
];
/** The DOM event type of an event name (for typing an inline handler's parameter in .tsx). */
export const eventType = (ev) => EVENT_TYPES.find(([re]) => re.test(ev))?.[1] ?? "Event";
/** The element type `e.target` stands for in a form field's handler. */
export const elementType = (tag) => ({ input: "HTMLInputElement", textarea: "HTMLTextAreaElement", select: "HTMLSelectElement", form: "HTMLFormElement" })[tag] ?? null;

// CSS properties React leaves unitless (a number stays a number)
const UNITLESS = new Set(["opacity", "zIndex", "flex", "flexGrow", "flexShrink", "fontWeight", "lineHeight", "order", "zoom", "orphans", "widows", "columnCount", "fillOpacity", "strokeOpacity", "strokeWidth", "gridRow", "gridColumn", "gridRowStart", "gridRowEnd", "gridColumnStart", "gridColumnEnd", "aspectRatio", "animationIterationCount", "tabSize", "scale"]);
/**
 * A style value: a numeric literal gets `px` where React would have added it.
 * @returns {{ text: string, px?: boolean, unsure?: boolean }}
 */
export function styleValue(ts, key, init, emit) {
  if (key.startsWith("--") || UNITLESS.has(key)) return { text: emit(init) };
  if (ts.isNumericLiteral(init)) return init.text === "0" ? { text: "0" } : { text: `"${init.text}px"`, px: true };
  if (ts.isPrefixUnaryExpression(init) && init.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(init.operand)) return { text: `"-${init.operand.text}px"`, px: true };
  if (ts.isStringLiteralLike(init) || ts.isTemplateExpression(init)) return { text: emit(init) };
  // an expression: React added px when it was a number; March can't tell before it runs
  const t = emit(init);
  return { text: t, unsure: /(width|height|top|left|right|bottom|size|margin|padding|gap|radius|inset|basis|indent|spacing)$/i.test(key) };
}

/** A header comment listing the notes, for the top of a converted file. */
export function notesHeader(notes, from, lang = "js") {
  if (!notes.length) return "";
  const lines = [`// march convert (${from} → March): ${notes.length} note${notes.length === 1 ? "" : "s"} to check`];
  for (const n of notes) lines.push(`//   ${n.line ? `line ${n.line}: ` : ""}${n.message} [${n.rule}]`);
  void lang;
  return `${lines.join("\n")}\n`;
}
