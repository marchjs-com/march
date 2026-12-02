// Colour swatches: an inline widget before each colour literal. The swatch is
// part of the layout (it takes width), so alignment stays exact. Clicking it
// emits "colorClick"; a colour-picker plugin can listen and call replaceColor.

import type { InlineWidget } from '../view/row.ts';
import type { Token } from '../lang/registry.ts';

export const NAMED_COLORS = new Set(('aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue ' +
  'blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan ' +
  'darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon ' +
  'darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey ' +
  'dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey ' +
  'honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral ' +
  'lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue ' +
  'lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine ' +
  'mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise ' +
  'mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered ' +
  'orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple ' +
  'rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue ' +
  'slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow ' +
  'yellowgreen').split(' '));

const COLOR_RE = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\([^()\n]*\)|\b[a-z]{3,20}\b/g;

const validCache = new Map<string, boolean>();
function isColor(s: string): boolean {
  let v = validCache.get(s);
  if (v === undefined) {
    v = typeof CSS !== 'undefined' && CSS.supports ? CSS.supports('color', s) : NAMED_COLORS.has(s) || /^#|\(/.test(s);
    validCache.set(s, v);
  }
  return v;
}

/**
 * Colour literals in a line. In CSS anywhere outside comments; elsewhere only
 * inside strings. Named colours only count in CSS values or as a whole string.
 */
export function findColors(text: string, tokens: Token[], langName: string): { from: number, to: number, color: string }[] {
  const out: { from: number, to: number, color: string }[] = [];
  const isCss = langName === 'css';
  const tokenAt = (p: number) => tokens.find((t) => t.from <= p && p < t.to);
  COLOR_RE.lastIndex = 0;
  for (let m; (m = COLOR_RE.exec(text)); ) {
    const s = m[0], from = m.index, to = from + s.length;
    const t = tokenAt(from);
    if (t && t.c === 'c') continue;
    const named = /^[a-z]+$/.test(s);
    if (named) {
      if (!NAMED_COLORS.has(s)) continue;
      if (isCss) { if (t && t.c === 'p') continue; if (!/:[^;{}]*$/.test(text.slice(0, from))) continue; }
      else if (!(t && t.c === 's' && t.from === from - 1 && t.to === to + 1)) continue; // "red" as a whole string
    } else if (!isCss && !(t && t.c === 's')) continue;
    if (!isColor(s)) continue;
    out.push({ from, to, color: s });
  }
  return out;
}

/**
 * Widget provider for the layout.
 */
export function colorWidgetProvider(langName: () => string, width: () => number): (text: string, tokens: Token[]) => InlineWidget[] {
  return (text, tokens) => findColors(text, tokens, langName()).map((c) => ({
    col: c.from, width: width(), cls: 'ce-swatch', data: { kind: 'color', color: c.color, from: c.from, to: c.to }, title: c.color,
  }));
}
