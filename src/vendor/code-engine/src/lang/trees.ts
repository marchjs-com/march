// Syntax trees for the languages other than JavaScript (which has js-tree.js): JSON, CSS, Python,
// HTML and Markdown. Each is a real parser of its grammar, not a bracket count:
// - JSON: the whole value grammar (objects, arrays, strings with escapes, numbers, literals);
// - CSS: rules, selectors, declarations, at-rules with preludes and nested blocks, values;
// - Python: statements by indentation (def, class, if/elif/else, for, while, try, with, match…)
//   and a full expression grammar with precedence (lambda, conditional, or/and/not, comparisons,
//   bitwise, arithmetic, unary, power, await, calls, subscripts, attributes, literals,
//   comprehensions, f-strings as strings);
// - HTML: elements with attributes, void elements, implied ends, comments, raw text (script, style);
// - Markdown: sections by heading level, fenced code, lists, quotes.
// Every parser recovers from errors (the tree is still built) and lists them with their span, so
// the editor can mark syntax errors without a language server.
//
// The nodes have the shape of js-tree.js (type, from, to, name?, children), so folding by
// structure, smart selection and the outline work the same way for every language.

import type { Node } from './js-tree.ts';

export type SyntaxError = { from: number; to: number; message: string };
export type ParseResult = { tree: Node; errors: SyntaxError[] };

const node = (type: string, from: number, to: number, name?: string): Node => (name === undefined ? { type, from, to, children: [] } : { type, from, to, name, children: [] });

/* ================================================================== JSON */

export function parseJson(text: string): ParseResult {
  const errors: SyntaxError[] = [];
  let i = 0;
  const n = text.length;
  const err = (message: string, from = i, to = Math.min(n, from + 1)) => { if (errors.length < 100) errors.push({ from, to, message }); };
  const ws = () => {
    for (;;) {
      while (i < n && /\s/.test(text[i])) i++;
      // Comments are not JSON, but JSONC files have them: read, and reported only in strict JSON.
      if (text.startsWith('//', i)) { while (i < n && text[i] !== '\n') i++; continue; }
      if (text.startsWith('/*', i)) { const e = text.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; continue; }
      break;
    }
  };
  const value = (): Node | null => {
    ws();
    const c = text[i], from = i;
    if (c === '{') {
      const o = node('object', from, from);
      i++;
      ws();
      if (text[i] === '}') { i++; o.to = i; return o; }
      for (;;) {
        ws();
        const kFrom = i;
        if (text[i] !== '"') { err('Anahtar bekleniyor (çift tırnaklı dizge)'); if (!skipTo(',}')) break; if (text[i] === ',') { i++; continue; } break; }
        string();
        const prop = node('property', kFrom, i, text.slice(kFrom + 1, Math.max(kFrom + 1, i - 1)));
        ws();
        if (text[i] !== ':') err('":" bekleniyor'); else i++;
        const v = value();
        if (v) prop.children.push(v);
        prop.to = v ? v.to : i;
        o.children.push(prop);
        ws();
        if (text[i] === ',') { const comma = i; i++; ws(); if (text[i] === '}') { err('Sonda fazladan virgül', comma, comma + 1); i++; break; } continue; }
        if (text[i] === '}') { i++; break; }
        err('"," ya da "}" bekleniyor');
        if (text[i] === '"') continue; // a comma left out before the next key: read on
        if (!skipTo(',}')) break;
        if (text[i] === ',') { i++; continue; }
        i++; break;
      }
      o.to = i;
      return o;
    }
    if (c === '[') {
      const a = node('array', from, from);
      i++;
      ws();
      if (text[i] === ']') { i++; a.to = i; return a; }
      for (;;) {
        const v = value();
        if (v) a.children.push(v);
        ws();
        if (text[i] === ',') { const comma = i; i++; ws(); if (text[i] === ']') { err('Sonda fazladan virgül', comma, comma + 1); i++; break; } continue; }
        if (text[i] === ']') { i++; break; }
        err('"," ya da "]" bekleniyor');
        if (/["{[\d\-tfn]/.test(text[i] ?? '')) continue; // a comma left out before the next value
        if (!skipTo(',]')) break;
        if (text[i] === ',') { i++; continue; }
        i++; break;
      }
      a.to = i;
      return a;
    }
    if (c === '"') { string(); return node('string', from, i); }
    const num = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(text.slice(i, i + 64));
    if (num && num[0]) { i += num[0].length; return node('number', from, i); }
    const lit = /^(true|false|null)\b/.exec(text.slice(i, i + 6));
    if (lit) { i += lit[0].length; return node('literal', from, i); }
    if (i >= n) { err('Değer bekleniyor', Math.max(0, n - 1), n); return null; }
    err('Geçersiz değer');
    skipTo(',}]');
    return null;
  };
  /** Skips to one of the characters (outside strings). */
  const skipTo = (chars: string) => {
    while (i < n && !chars.includes(text[i])) { if (text[i] === '"') string(); else i++; }
    return i < n;
  };
  const string = () => {
    const from = i;
    i++;
    while (i < n && text[i] !== '"' && text[i] !== '\n') {
      if (text[i] === '\\') {
        const e = text[i + 1];
        if (e === 'u' ? !/^[0-9a-fA-F]{4}$/.test(text.slice(i + 2, i + 6)) : !'"\\/bfnrt'.includes(e ?? '')) err('Geçersiz kaçış', i, i + 2);
        i += e === 'u' ? 6 : 2;
        continue;
      }
      i++;
    }
    if (text[i] !== '"') err('Kapanmamış dizge', from, i);
    else i++;
  };
  const root = node('program', 0, n);
  const v = value();
  if (v) root.children.push(v);
  ws();
  if (i < n) err('Değerden sonra fazladan metin', i, n);
  return { tree: root, errors };
}

/* ================================================================== CSS */

export function parseCss(text: string): ParseResult {
  const errors: SyntaxError[] = [];
  const n = text.length;
  let i = 0;
  const err = (message: string, from = i, to = Math.min(n, from + 1)) => { if (errors.length < 100) errors.push({ from, to, message }); };
  const ws = () => {
    for (;;) {
      while (i < n && /\s/.test(text[i])) i++;
      if (text.startsWith('/*', i)) { const e = text.indexOf('*/', i + 2); if (e < 0) { err('Kapanmamış yorum', i, n); i = n; } else i = e + 2; continue; }
      break;
    }
  };
  /** Reads up to one of the stop characters at depth 0 (strings, comments, brackets skipped). */
  const until = (stops: string) => {
    const depth: string[] = [];
    while (i < n) {
      const c = text[i];
      if (c === '"' || c === "'") { const q = c; i++; while (i < n && text[i] !== q && text[i] !== '\n') i += text[i] === '\\' ? 2 : 1; if (text[i] !== q) err('Kapanmamış dizge'); i++; continue; }
      if (text.startsWith('/*', i)) { const e = text.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; continue; }
      if (!depth.length && stops.includes(c)) return;
      if (c === '(' || c === '[') depth.push(c === '(' ? ')' : ']');
      else if (c === ')' || c === ']') { if (depth[depth.length - 1] === c) depth.pop(); else if (!depth.length && stops.includes(c)) return; else err(`Beklenmeyen "${c}"`); }
      i++;
    }
  };
  /** Rules and declarations until "}" (or the end). */
  const block = (parent: Node, top: boolean): void => {
    for (;;) {
      ws();
      if (i >= n) { if (!top) err('Kapanmamış blok "{"', parent.from, parent.from + 1); return; }
      if (text[i] === '}') { if (top) { err('Fazladan "}"'); i++; continue; } i++; return; }
      if (text[i] === ';') { i++; continue; }
      const from = i;
      if (text[i] === '@') {
        const name = /^@[\w-]+/.exec(text.slice(i, i + 64))?.[0] ?? '@';
        i += name.length;
        until('{;}');
        const at = node('at-rule', from, i, (name + text.slice(from + name.length, i).replace(/\s+/g, ' ').trimEnd()).trim());
        if (text[i] === '{') { i++; block(at, false); }
        else if (text[i] === ';') i++;
        at.to = i;
        parent.children.push(at);
        continue;
      }
      // A declaration (name: value) or a rule (selector { … }): what comes first, ";" or "{"?
      const save = i;
      until('{;}');
      const isRule = text[i] === '{';
      i = save;
      if (isRule) {
        until('{');
        const sel = text.slice(from, i).trim();
        if (!sel) err('Seçici bekleniyor', from, from + 1);
        const rule = node('rule', from, i, sel.replace(/\s+/g, ' '));
        // Each selector of a list (a, b > c) as a child.
        let off = from;
        for (const part of text.slice(from, i).split(',')) { const lead = part.length - part.trimStart().length; if (part.trim()) rule.children.push(node('selector', off + lead, off + lead + part.trim().length, part.trim())); off += part.length + 1; }
        i++;
        block(rule, false);
        rule.to = i;
        parent.children.push(rule);
        continue;
      }
      const m = /^(--[\w-]+|-?[A-Za-z_][\w-]*)\s*:/.exec(text.slice(i, i + 200));
      if (!m) { err('Özellik ya da kural bekleniyor', i, Math.min(n, i + 1)); until(';}'); if (text[i] === ';') i++; continue; }
      i += m[0].length;
      const vFrom = i;
      until(';}');
      const value = text.slice(vFrom, i).trim();
      if (!value) err(`"${m[1]}" için değer yok`, from, i);
      const decl = node('declaration', from, i, m[1]);
      decl.children.push(node('value', vFrom + (text.slice(vFrom, i).length - text.slice(vFrom, i).trimStart().length), vFrom + text.slice(vFrom, i).trimEnd().length));
      if (text[i] === ';') i++;
      parent.children.push(decl);
      if (top) err('Kural dışında bildirim', from, decl.to);
    }
  };
  const root = node('program', 0, n);
  block(root, true);
  return { tree: root, errors };
}

/* ================================================================== Python */

/** Python operators by precedence (lowest first) for the binary levels of the expression grammar. */
const PY_BINARY = [['or'], ['and'], null /* not */, ['<', '>', '==', '>=', '<=', '!=', 'in', 'not in', 'is', 'is not'], ['|'], ['^'], ['&'], ['<<', '>>'], ['+', '-'], ['*', '@', '/', '//', '%']];
const PY_KEYWORDS = new Set(['False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield']);

export type PyTok = { t: 'name' | 'num' | 'str' | 'op' | 'nl' | 'indent' | 'dedent' | 'end'; v: string; from: number; to: number };

/** Python tokens with NEWLINE / INDENT / DEDENT (inside brackets lines join). */
function pyTokens(text: string, errors: SyntaxError[]): PyTok[] {
  const out: PyTok[] = [];
  const n = text.length;
  const indents = [0];
  let i = 0, depth = 0, lineStart = true, openIndent = 0, lineIndent = 0;
  while (i < n) {
    // Inside brackets lines join; but a line indented less than the one where the outermost bracket
    // opened (or as much, starting with a statement keyword) cannot be a continuation: the bracket
    // was left open, and the line starts afresh (the parser reports the unclosed bracket).
    if (lineStart && depth > 0) {
      let j = i, col = 0;
      while (j < n && (text[j] === ' ' || text[j] === '\t')) { col += text[j] === '\t' ? 8 - (col % 8) : 1; j++; }
      const rest = text.slice(j, j + 12);
      if (j < n && text[j] !== '\n' && text[j] !== '#' && !/^[)\]}]/.test(rest) &&
        (col < openIndent || (col === openIndent && /^(?:def|class|if|elif|else|for|while|try|except|finally|with|return|import|from|@)\b/.test(rest)))) {
        depth = 0;
        out.push({ t: 'nl', v: '', from: i, to: i });
      }
      if (depth > 0) lineStart = false; // a continuation line: no indentation tokens
    }
    if (lineStart && depth === 0) {
      let col = 0, j0 = i;
      while (j0 < n && (text[j0] === ' ' || text[j0] === '\t')) { col += text[j0] === '\t' ? 8 - (col % 8) : 1; j0++; }
      lineIndent = col;
    }
    if (lineStart && depth === 0) {
      let col = 0, j = i;
      while (j < n && (text[j] === ' ' || text[j] === '\t')) { col += text[j] === '\t' ? 8 - (col % 8) : 1; j++; }
      // Blank and comment-only lines do not count for indentation.
      if (j >= n || text[j] === '\n' || text[j] === '#' || text[j] === '\r') { i = j; while (i < n && text[i] !== '\n') i++; i++; continue; }
      if (col > indents[indents.length - 1]) { indents.push(col); out.push({ t: 'indent', v: '', from: j, to: j }); }
      else {
        while (col < indents[indents.length - 1]) { indents.pop(); out.push({ t: 'dedent', v: '', from: j, to: j }); }
        if (col !== indents[indents.length - 1]) errors.push({ from: i, to: j, message: 'Girinti önceki düzeylerin hiçbirine uymuyor' });
      }
      i = j;
      lineStart = false;
    }
    const c = text[i];
    if (c === '\n') { if (depth === 0) out.push({ t: 'nl', v: '', from: i, to: i + 1 }); i++; lineStart = true; continue; }
    if (c === ' ' || c === '\t' || c === '\r' || c === '\f') { i++; continue; }
    if (c === '\\' && text[i + 1] === '\n') { i += 2; continue; }
    if (c === '#') { while (i < n && text[i] !== '\n') i++; continue; }
    const from = i;
    const str = /^([rRbBuUfF]{0,2})('''|"""|'|")/.exec(text.slice(i, i + 5));
    if (str) {
      const q = str[2], raw = /r/i.test(str[1]);
      i += str[0].length;
      for (;;) {
        if (i >= n || (q.length === 1 && text[i] === '\n')) { errors.push({ from, to: i, message: 'Kapanmamış dizge' }); break; }
        if (text[i] === '\\' && !raw) { i += 2; continue; }
        if (text[i] === '\\' && raw) { i += 2; continue; }
        if (text.startsWith(q, i)) { i += q.length; break; }
        i++;
      }
      out.push({ t: 'str', v: text.slice(from, i), from, to: i });
      continue;
    }
    const num = /^(?:0[xX][\da-fA-F_]+|0[oO][0-7_]+|0[bB][01_]+|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?[jJ]?)/.exec(text.slice(i, i + 64));
    if (num && num[0] && /\d/.test(num[0])) { i += num[0].length; out.push({ t: 'num', v: num[0], from, to: i }); continue; }
    const id = /^[\p{L}_][\p{L}\p{N}_]*/u.exec(text.slice(i, i + 256));
    if (id) { i += id[0].length; out.push({ t: 'name', v: id[0], from, to: i }); continue; }
    const op = /^(?:\*\*=|\/\/=|>>=|<<=|->|:=|\*\*|\/\/|<<|>>|<=|>=|==|!=|[+\-*/%@&|^]=|[-+*/%@&|^~<>()[\]{},:;.=])/.exec(text.slice(i, i + 3));
    if (op) {
      if ('([{'.includes(op[0])) { if (depth === 0) openIndent = lineIndent; depth++; }
      else if (')]}'.includes(op[0])) depth = Math.max(0, depth - 1);
      i += op[0].length;
      out.push({ t: 'op', v: op[0], from, to: i });
      continue;
    }
    errors.push({ from: i, to: i + 1, message: `Beklenmeyen karakter "${c}"` });
    i++;
  }
  out.push({ t: 'nl', v: '', from: n, to: n });
  while (indents.length > 1) { indents.pop(); out.push({ t: 'dedent', v: '', from: n, to: n }); }
  out.push({ t: 'end', v: '', from: n, to: n });
  return out;
}

export function parsePython(text: string): ParseResult {
  const errors: SyntaxError[] = [];
  const toks = pyTokens(text, errors);
  let k = 0;
  const peek = (o = 0) => toks[Math.min(k + o, toks.length - 1)];
  const at = (v: string) => peek().v === v && (peek().t === 'op' || peek().t === 'name');
  const err = (message: string, t = peek()) => { if (errors.length < 100) errors.push({ from: t.from, to: Math.max(t.to, t.from + 1), message }); };
  const expect = (v: string) => { if (at(v)) { k++; return true; } err(`"${v}" bekleniyor`); return false; };
  const prevEnd = () => toks[Math.max(0, k - 1)].to;

  /* ---------------- expressions (precedence climbing) */
  function expr(): Node | null {
    if (at('lambda')) {
      const from = peek().from; k++;
      while (!at(':') && peek().t !== 'nl' && peek().t !== 'end') k++;
      expect(':');
      const body = expr();
      const e = node('lambda', from, prevEnd());
      if (body) e.children.push(body);
      return e;
    }
    const a = binary(0);
    if (a && at('if') ) {
      // a if cond else b
      k++;
      const cond = binary(0);
      expect('else');
      const b = expr();
      const e = node('conditional', a.from, prevEnd());
      for (const x of [a, cond, b]) if (x) e.children.push(x);
      return e;
    }
    if (a && at(':=')) { k++; const v = expr(); const e = node('assignment-expression', a.from, prevEnd()); e.children.push(a); if (v) e.children.push(v); return e; }
    return a;
  }
  function binary(level: number): Node | null {
    if (level >= PY_BINARY.length) return unary();
    const ops = PY_BINARY[level];
    if (ops === null) {
      if (at('not')) { const from = peek().from; k++; const x = binary(level); const e = node('not', from, prevEnd()); if (x) e.children.push(x); return e; }
      return binary(level + 1);
    }
    let left = binary(level + 1);
    for (;;) {
      let op = peek().v;
      if (op === 'not' && peek(1).v === 'in') op = 'not in';
      if (op === 'is' && peek(1).v === 'not') op = 'is not';
      if (!ops.includes(op) || (peek().t !== 'op' && peek().t !== 'name')) break;
      k += op.includes(' ') ? 2 : 1;
      const right = binary(level + 1);
      if (!right) err('İşlemden sonra ifade bekleniyor');
      const e = node('binary', left ? left.from : prevEnd(), prevEnd(), op);
      if (left) e.children.push(left);
      if (right) e.children.push(right);
      left = e;
    }
    return left;
  }
  function unary(): Node | null {
    if (at('-') || at('+') || at('~')) { const from = peek().from; const op = peek().v; k++; const x = unary(); const e = node('unary', from, prevEnd(), op); if (x) e.children.push(x); return e; }
    if (at('await')) { const from = peek().from; k++; const x = unary(); const e = node('await', from, prevEnd()); if (x) e.children.push(x); return e; }
    const base = postfix();
    if (base && at('**')) { k++; const x = unary(); const e = node('binary', base.from, prevEnd(), '**'); e.children.push(base); if (x) e.children.push(x); return e; }
    return base;
  }
  /** Atom with calls, subscripts and attributes. */
  function postfix(): Node | null {
    let a = atom();
    if (!a) return null;
    for (;;) {
      if (at('(')) { const args = group('(', ')', 'arguments'); const e = node('call', a.from, args.to, a.type === 'name' || a.type === 'attribute' ? a.name : undefined); e.children.push(a, args); a = e; continue; }
      if (at('[')) { const idx = group('[', ']', 'subscript-index'); const e = node('subscript', a.from, idx.to); e.children.push(a, idx); a = e; continue; }
      if (at('.')) { k++; const t = peek(); if (t.t !== 'name') err('Nitelik adı bekleniyor'); else k++; const e = node('attribute', a.from, prevEnd(), t.t === 'name' ? t.v : undefined); e.children.push(a); a = e; continue; }
      return a;
    }
  }
  /** A bracketed list of expressions (with comprehensions, keyword arguments, slices, starred items).
   */
  function group(open: string, close: string, type: string): Node {
    const from = peek().from;
    k++;
    const g = node(type, from, from);
    while (!at(close) && peek().t !== 'end') {
      // A line break here: the bracket was left open (the tokenizer ended the line); reported below.
      if (peek().t === 'nl' || peek().t === 'indent' || peek().t === 'dedent') break;
      if (at('*') || at('**') || (type === 'parameters' && at('/'))) {
        k++;
        // A bare "*" or "/" in parameters: a separator, no expression follows.
        if (at(',') || at(close)) { if (at(',')) k++; continue; }
      }
      // keyword argument name=value
      if (peek().t === 'name' && peek(1).v === '=' ) k += 2;
      const startK = k;
      const e = at(':') ? null : expr();
      if (e) g.children.push(e);
      if (at(':')) { k++; if (!at(close) && !at(',') && !at(':')) { const v = expr(); if (v) g.children.push(v); } continue; } // dict entry or slice
      if (at('for') || (at('async') && peek(1).v === 'for')) { comprehension(g); continue; }
      if (at(',')) { k++; continue; }
      if (at(close)) break;
      err(`"," ya da "${close}" bekleniyor`);
      if (k === startK) k++;
      // Recover: skip to the next comma or the closer.
      while (!at(',') && !at(close) && peek().t !== 'end' && peek().t !== 'nl') k++;
      if (peek().t === 'nl') break;
    }
    if (!at(close)) err(`Kapanmamış "${open}"`, { t: "op", v: open, from, to: from + 1 }); else k++;
    g.to = prevEnd();
    return g;
  }
  /** "for x in y if z" parts of a comprehension. */
  function comprehension(g: Node) {
    while (at('for') || at('async') || at('if')) {
      const from = peek().from;
      if (at('async')) k++;
      if (at('for')) { k++; targetList(); expect('in'); const it = binary(0); const c = node('comprehension-for', from, prevEnd()); if (it) c.children.push(it); g.children.push(c); }
      else { k++; const cond = binary(0); const c = node('comprehension-if', from, prevEnd()); if (cond) c.children.push(cond); g.children.push(c); }
    }
  }
  function targetList() { do { if (at(',')) k++; if (at('*')) k++; postfix(); } while (at(',')); }
  function atom(): Node | null {
    const t = peek();
    if (t.t === 'num') { k++; return node('number', t.from, t.to); }
    if (t.t === 'str') {
      // Adjacent strings are one string.
      const from = t.from;
      while (peek().t === 'str') k++;
      return node('string', from, prevEnd());
    }
    if (t.t === 'name') {
      if (t.v === 'True' || t.v === 'False' || t.v === 'None') { k++; return node('literal', t.from, t.to); }
      if (PY_KEYWORDS.has(t.v) && !['print', 'match', 'case', 'type'].includes(t.v)) { err(`Burada "${t.v}" olamaz`); return null; }
      k++;
      return node('name', t.from, t.to, t.v);
    }
    if (t.v === '(') { const g = group('(', ')', 'tuple'); if (g.children.length === 1 && !text.slice(g.from, g.to).replace(/\s/g, '').endsWith(',)')) g.type = 'parenthesized'; return g; }
    if (t.v === '[') return group('[', ']', 'list');
    if (t.v === '{') return group('{', '}', 'dict');
    if (t.v === '...') { k++; return node('literal', t.from, t.to); }
    if (t.v === '.' && peek(1).v === '.' && peek(2).v === '.') { k += 3; return node('literal', t.from, prevEnd()); }
    if (t.t !== 'nl' && t.t !== 'end') err('İfade bekleniyor');
    return null;
  }
  /** Expression list (a, b = …). */
  function exprList() {
    const first = at('*') ? (k++, expr()) : expr();
    if (!at(',')) return first;
    const t = node('tuple', first ? first.from : peek().from, first ? first.to : peek().from);
    if (first) t.children.push(first);
    while (at(',')) { k++; if (peek().t === 'nl' || at('=') || at(')') || at(':')) break; const e = at('*') ? (k++, expr()) : expr(); if (e) t.children.push(e); }
    t.to = prevEnd();
    return t;
  }

  /* ---------------- statements */
  const COMPOUND = new Set(['def', 'class', 'if', 'elif', 'else', 'for', 'while', 'try', 'except', 'finally', 'with', 'async', 'match', 'case']);
  function statements(parent: Node, untilDedent = false): void {
    for (;;) {
      const t = peek();
      if (t.t === 'end') return;
      if (t.t === 'dedent') { if (untilDedent) { k++; return; } k++; continue; }
      if (t.t === 'nl') { k++; continue; }
      if (t.t === 'indent') { err('Beklenmeyen girinti'); k++; const blk = node('block', t.from, t.from); statements(blk, true); parent.children.push(...blk.children); continue; }
      const s = statement();
      if (s) parent.children.push(s);
    }
  }
  function statement(): Node | null {
    const t = peek();
    // "match" and "case" are soft keywords: statements only when the line goes on and ends with ":".
    const soft = (t.v === 'match' || t.v === 'case') && !['=', '.'].includes(peek(1).v) && peek(1).t !== 'nl' && lineEndsWithColon();
    if (t.t === 'name' && (COMPOUND.has(t.v) && (soft || (t.v !== 'match' && t.v !== 'case')))) return compound();
    if (t.v === '@') {
      const from = t.from;
      while (at('@')) { k++; expr(); if (peek().t === 'nl') k++; }
      const s = compound();
      if (s) s.from = from;
      return s;
    }
    return simpleLine();
  }
  /** Is the last token of this logical line ":" (a compound statement header)? */
  function lineEndsWithColon() {
    let j = k;
    while (toks[j] && toks[j].t !== 'nl' && toks[j].t !== 'end') j++;
    return toks[j - 1]?.v === ':';
  }
  /** Simple statements separated by ";" up to the end of the line. */
  function simpleLine() {
    const from = peek().from;
    const parts: Node[] = [];
    for (;;) {
      const s = simple();
      if (s) parts.push(s);
      if (at(';')) { k++; if (peek().t === 'nl') break; continue; }
      break;
    }
    if (peek().t !== 'nl' && peek().t !== 'end') {
      err('Satır sonu bekleniyor');
      while (peek().t !== 'nl' && peek().t !== 'end') k++;
    }
    if (peek().t === 'nl') k++;
    if (parts.length === 1) return parts[0];
    const g = node('statement', from, parts.length ? parts[parts.length - 1].to : from);
    g.children.push(...parts);
    return g;
  }
  function simple(): Node | null {
    const t = peek(), from = t.from;
    const kw = t.t === 'name' ? t.v : '';
    const one = (type: string, withExpr: boolean) => { k++; const e = withExpr && peek().t !== 'nl' && !at(';') ? exprList() : null; const s = node(type, from, prevEnd()); if (e) s.children.push(e); return s; };
    switch (kw) {
      case 'pass': case 'break': case 'continue': return one(kw, false);
      case 'return': case 'del': case 'assert': return one(kw, true);
      case 'yield': return one('yield', true);
      case 'raise': { const s = one('raise', true); if (at('from')) { k++; const c = expr(); if (c) s.children.push(c); s.to = prevEnd(); } return s; }
      case 'global': case 'nonlocal': { k++; while (peek().t === 'name' || at(',')) k++; return node(kw, from, prevEnd()); }
      case 'import': case 'from': {
        k++;
        while (peek().t !== 'nl' && !at(';') && peek().t !== 'end') {
          if (at('(')) { k++; while (!at(')') && peek().t !== 'end') k++; expect(')'); continue; }
          k++;
        }
        return node('import', from, prevEnd());
      }
    }
    const target = exprList();
    if (!target) { if (peek().t !== 'nl') k++; return null; }
    // Assignment, augmented assignment, annotation.
    if (at(':') ) { k++; const ann = expr(); const s = node('annotated-assignment', from, prevEnd()); s.children.push(target); if (ann) s.children.push(ann); if (at('=')) { k++; const v = exprList(); if (v) s.children.push(v); s.to = prevEnd(); } return s; }
    if (/^(?:[+\-*/%@&|^]|\*\*|\/\/|<<|>>)=$/.test(peek().v) && peek().t === 'op') { const op = peek().v; k++; const v = exprList(); const s = node('augmented-assignment', from, prevEnd(), op); s.children.push(target); if (v) s.children.push(v); return s; }
    if (at('=')) {
      const s = node('assignment', from, from);
      s.children.push(target);
      while (at('=')) { k++; const v = at('yield') ? (k++, exprList()) : exprList(); if (!v) err('"=" işaretinden sonra değer bekleniyor'); else s.children.push(v); }
      s.to = prevEnd();
      return s;
    }
    const s = node('expression', from, target.to);
    s.children.push(target);
    return s;
  }
  /** Compound statements: header, ":", then a block (indented) or a simple statement on the line. */
  function compound() {
    const t = peek(), from = t.from;
    if (t.v === 'async') k++;
    const kw = peek().v;
    k++;
    let name: string | undefined;
    const type = kw === 'def' ? 'function' : kw === 'class' ? 'class' : kw;
    /** The header's parts (parameters, condition, iterable…), children before the body. */
    const head: Node[] = [];
    const keep = (x: Node | null | undefined) => { if (x) head.push(x); };
    if (kw === 'def' || kw === 'class') {
      if (peek().t === 'name') { name = peek().v; k++; } else err('Ad bekleniyor');
      if (at('[')) keep(group('[', ']', 'type-parameters'));
      if (at('(')) keep(group('(', ')', kw === 'def' ? 'parameters' : 'bases'));
      else if (kw === 'def') err('"(" bekleniyor');
      if (at('->')) { k++; keep(expr()); }
    } else if (kw === 'for') { const tf = peek().from; targetList(); keep(node('target', tf, prevEnd())); expect('in'); keep(exprList()); }
    else if (kw === 'except') { if (at('*')) k++; if (!at(':')) { keep(expr()); if (at('as')) { k += 2; } } }
    else if (kw === 'with') { do { if (at(',')) k++; keep(expr()); if (at('as')) { k++; keep(postfix()); } } while (at(',')); }
    else if (kw === 'else' || kw === 'try' || kw === 'finally') { /* no header */ }
    else if (kw === 'case') { keep(exprList()); if (at('if')) { k++; keep(expr()); } }
    else { const e = exprList(); if (!e) err('Koşul bekleniyor'); keep(e); }
    const s = node(type, from, prevEnd(), name);
    s.children.push(...head);
    if (!at(':')) { err('":" bekleniyor'); while (peek().t !== 'nl' && peek().t !== 'end' && !at(':')) k++; }
    if (at(':')) k++;
    if (peek().t === 'nl') {
      k++;
      if (peek().t !== 'indent') { err('Girintili blok bekleniyor'); s.to = prevEnd(); return s; }
      k++;
      const body = node('block', peek().from, peek().from);
      statements(body, true);
      body.to = lastTokenEnd(body);
      s.children.push(body);
      s.to = body.to;
    } else {
      const body = simpleLine();
      if (body) s.children.push(body);
      s.to = body ? body.to : prevEnd();
    }
    return s;
  }
  function lastTokenEnd(b: Node) { let j = k - 1; while (j > 0 && (toks[j].t === 'nl' || toks[j].t === 'dedent' || toks[j].t === 'indent')) j--; return Math.max(b.from, toks[j].to); }

  const root = node('program', 0, text.length);
  statements(root);
  return { tree: root, errors };
}

/* ================================================================== HTML */

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style', 'textarea', 'title']);
/** An open element ends when one of these starts (p before a block, li before li…). */
const IMPLIED: Record<string, string[]> = {
  p: ['p', 'div', 'ul', 'ol', 'table', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'section', 'article', 'header', 'footer', 'form', 'pre', 'blockquote'],
  li: ['li'], dt: ['dt', 'dd'], dd: ['dt', 'dd'], tr: ['tr'], td: ['td', 'th', 'tr'], th: ['td', 'th', 'tr'], option: ['option', 'optgroup'],
};

export function parseHtml(text: string): ParseResult {
  const errors: SyntaxError[] = [];
  const n = text.length;
  const root = node('program', 0, n);
  const stack: Node[] = [root];
  const top = () => stack[stack.length - 1];
  let i = 0;
  while (i < n) {
    const lt = text.indexOf('<', i);
    if (lt < 0) break;
    i = lt;
    if (text.startsWith('<!--', i)) {
      const e = text.indexOf('-->', i + 4);
      const end = e < 0 ? n : e + 3;
      if (e < 0) errors.push({ from: i, to: n, message: 'Kapanmamış yorum' });
      top().children.push(node('comment', i, end));
      i = end;
      continue;
    }
    if (text.startsWith('<!', i) || text.startsWith('<?', i)) { const e = text.indexOf('>', i); i = e < 0 ? n : e + 1; continue; }
    const close = /^<\/([A-Za-z][\w:-]*)\s*>/.exec(text.slice(i, i + 128));
    if (close) {
      const name = close[1].toLowerCase();
      const idx = stack.map((x) => x.name).lastIndexOf(name);
      if (idx <= 0) errors.push({ from: i, to: i + close[0].length, message: `Açılmamış öğe kapatılıyor: </${name}>` });
      else {
        for (let d = stack.length - 1; d > idx; d--) if (!IMPLIED[(stack[d].name as string)]) errors.push({ from: stack[d].from, to: stack[d].from + 1 + (stack[d].name?.length ?? 0), message: `Kapanmamış öğe: <${stack[d].name}>` });
        for (let d = stack.length - 1; d >= idx; d--) stack[d].to = i + close[0].length;
        stack.length = idx;
      }
      i += close[0].length;
      continue;
    }
    const open = /^<([A-Za-z][\w:-]*)/.exec(text.slice(i, i + 128));
    if (!open) { i++; continue; }
    const name = open[1].toLowerCase();
    const from = i;
    i += open[0].length;
    const el = node('element', from, from, name);
    // Attributes up to ">" (quoted values may hold ">").
    while (i < n && text[i] !== '>' && !(text[i] === '/' && text[i + 1] === '>')) {
      if (/\s/.test(text[i])) { i++; continue; }
      const a = /^([^\s=/>"']+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s>"']+))?/.exec(text.slice(i, i + 4096));
      if (!a) { errors.push({ from: i, to: i + 1, message: 'Geçersiz öznitelik' }); i++; continue; }
      if (a[2] && /^["']/.test(a[2]) && a[2].length < 2) errors.push({ from: i, to: i + a[0].length, message: 'Kapanmamış öznitelik değeri' });
      el.children.push(node('attribute', i, i + a[0].length, a[1]));
      i += a[0].length;
    }
    if (i >= n) { errors.push({ from, to: n, message: `Kapanmamış etiket <${name}` }); el.to = n; top().children.push(el); break; }
    const selfClose = text[i] === '/';
    i += selfClose ? 2 : 1;
    // An open p / li / td… ends where this element begins.
    while (stack.length > 1) {
      const cur = (top().name as string);
      if (IMPLIED[cur]?.includes(name)) { top().to = from; stack.pop(); } else break;
    }
    el.to = i;
    top().children.push(el);
    if (VOID.has(name) || selfClose) continue;
    if (RAW.has(name)) {
      const end = text.toLowerCase().indexOf(`</${name}`, i);
      const stop = end < 0 ? n : end;
      if (end < 0) errors.push({ from, to: from + name.length + 1, message: `Kapanmamış <${name}>` });
      el.children.push(node('raw-text', i, stop));
      const gt = end < 0 ? n : text.indexOf('>', end);
      i = gt < 0 ? n : gt + 1;
      el.to = i;
      continue;
    }
    stack.push(el);
  }
  for (let d = stack.length - 1; d > 0; d--) {
    const el = stack[d];
    el.to = n;
    if (!IMPLIED[(el.name as string)] && !['html', 'body', 'head'].includes((el.name as string))) errors.push({ from: el.from, to: el.from + 1 + (el.name?.length ?? 0), message: `Kapanmamış öğe: <${el.name}>` });
  }
  return { tree: root, errors };
}

/* ================================================================== Markdown */

export function parseMarkdown(text: string): ParseResult {
  const errors: SyntaxError[] = [];
  const root = node('program', 0, text.length);
  const sections: { level: number; node: Node }[] = [{ level: 0, node: root }];
  const lines = text.split('\n');
  let off = 0;
  let fence: Node | null = null, fenceMark = '';
  let list: Node | null = null, quote: Node | null = null;
  const close = (to: number) => { for (const s of sections) if (s.node !== root) s.node.to = Math.max(s.node.from, to); };
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li], end = off + line.length;
    const parent = sections[sections.length - 1].node;
    if (fence) {
      if (line.trimStart().startsWith(fenceMark)) { fence.to = end; fence = null; }
      off = end + 1; continue;
    }
    const f = /^\s*(```+|~~~+)\s*([\w+-]*)/.exec(line);
    if (f) { fence = node('code-block', off, end, f[2] || undefined); fenceMark = f[1]; parent.children.push(fence); list = quote = null; off = end + 1; continue; }
    const h = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    if (h) {
      const level = h[1].length;
      while (sections.length > 1 && sections[sections.length - 1].level >= level) { const s = sections.pop() as { node: Node }; s.node.to = lastNonBlank(lines, li, off); }
      const sec = node('section', off, end, h[2]);
      sections[sections.length - 1].node.children.push(sec);
      sections.push({ level, node: sec });
      list = quote = null;
      off = end + 1; continue;
    }
    if (/^\s*(?:[-*+]|\d+[.)])\s+/.test(line)) {
      if (!list) { list = node('list', off, end); parent.children.push(list); }
      list.children.push(node('item', off, end));
      list.to = end;
    } else if (/^\s*>/.test(line)) {
      if (!quote) { quote = node('quote', off, end); parent.children.push(quote); }
      quote.to = end;
    } else if (!line.trim()) { list = null; quote = null; }
    else if (list && /^\s+\S/.test(line)) { list.to = end; const last = list.children[list.children.length - 1]; if (last) last.to = end; }
    else { list = null; quote = null; }
    off = end + 1;
  }
  if (fence) { errors.push({ from: fence.from, to: fence.from + fenceMark.length, message: 'Kapanmamış kod bloğu' }); fence.to = text.length; }
  close(text.length);
  for (let s = sections.length - 1; s > 0; s--) sections[s].node.to = lastNonBlank(lines, lines.length, text.length + 1);
  return { tree: root, errors };
}
/** End offset of the last non-blank line before line index `li` (whose start is `off`). */
function lastNonBlank(lines: string[], li: number, off: number) {
  let o = off - 1, j = li - 1;
  while (j >= 0 && !lines[j].trim()) { o -= lines[j].length + 1; j--; }
  return Math.max(0, o);
}

/* ================================================================== by language */

/** Parsers by editor language name. */
export const PARSERS: Record<string, (text: string) => ParseResult> = {
  json: parseJson, css: parseCss, python: parsePython, html: parseHtml, markdown: parseMarkdown,
};
