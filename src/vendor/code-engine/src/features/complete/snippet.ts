// Snippet bodies in the common syntax: $1, ${1}, ${1:default}, $0 (final
// caret), ${TM_SELECTED_TEXT} style variables are left out. Placeholders with
// the same number are edited together. Indentation of continuation lines
// follows the line the snippet is inserted into.

/** offsets relative to the snippet start */
export type TabStop = { index: number; ranges: { from: number; to: number }[] };
/** stops in visiting order ($1, $2, …, $0 last) */
export type ParsedSnippet = { text: string; stops: TabStop[] };

export function parseSnippet(body: string, indent = '', indentUnit = '\t'): ParsedSnippet {
  let text = '';
  const stops = new Map<number, { from: number; to: number }[]>();
  const open: { index: number; from: number }[] = [];
  let i = 0;
  while (i < body.length) {
    const ch = body[i];
    if (ch === '\\' && i + 1 < body.length) { text += body[i + 1]; i += 2; continue; }
    if (ch === '$') {
      let m = /^\$(\d+)/.exec(body.slice(i));
      if (m) { add(Number(m[1]), text.length, text.length); i += m[0].length; continue; }
      m = /^\$\{(\d+)(:?)/.exec(body.slice(i));
      if (m) {
        if (!m[2]) { add(Number(m[1]), text.length, text.length); i = body.indexOf('}', i) + 1; continue; }
        open.push({ index: Number(m[1]), from: text.length });
        i += m[0].length;
        continue;
      }
    }
    if (ch === '}' && open.length) { const o = open.pop() as { index: number; from: number }; add(o.index, o.from, text.length); i++; continue; }
    if (ch === '\n') { text += '\n' + indent; i++; continue; }
    if (ch === '\t') { text += indentUnit; i++; continue; }
    text += ch;
    i++;
  }
  function add(index: number, from: number, to: number) {
    if (!stops.has(index)) stops.set(index, []);
    (stops.get(index) as { from: number; to: number }[]).push({ from, to });
  }
  const order = [...stops.keys()].filter((k) => k > 0).sort((a, b) => a - b);
  const list: TabStop[] = order.map((index) => ({ index, ranges: stops.get(index) as { from: number; to: number }[] }));
  // Mirrors take the default text of the first occurrence.
  for (const s of list) {
    const first = s.ranges[0];
    const def = text.slice(first.from, first.to);
    for (let r = 1; r < s.ranges.length; r++) {
      const x = s.ranges[r];
      if (x.to === x.from && def) {
        text = text.slice(0, x.from) + def + text.slice(x.to);
        shiftAll(x.from, def.length, s, r);
      }
    }
  }
  list.push({ index: 0, ranges: stops.get(0) ?? [{ from: text.length, to: text.length }] });
  return { text, stops: list };

  function shiftAll(at: number, d: number, self: TabStop, selfIdx: number) {
    for (const s of [...list, { index: 0, ranges: stops.get(0) ?? [] }]) {
      for (let r = 0; r < s.ranges.length; r++) {
        const x = s.ranges[r];
        if (s === self && r === selfIdx) { x.to += d; continue; }
        if (x.from > at || (x.from === at && !(s === self && r === selfIdx))) { if (x.from >= at) { x.from += d; x.to += d; } }
        else if (x.to > at) x.to += d;
      }
    }
  }
}

/** Plain text of a snippet (for multi-cursor insertion). */
export function snippetText(body: string): string { return parseSnippet(body).text; }
