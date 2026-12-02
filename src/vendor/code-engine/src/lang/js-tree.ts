// A small syntax tree for JavaScript / TypeScript / JSX: blocks, objects, arrays, calls, functions,
// classes, methods, switch cases, statements, template literals and block comments, each with its
// span. It is not a full parser (no expression grammar): it reads the bracket structure with the
// language's rules for strings, comments, regex literals and templates, and names what it can.
// That is enough for folding by structure (case clauses, multi-line statements such as promise
// chains), for selecting a statement / a function at once, and for an outline without a server.
//
// Incremental: the text is cut at top-level statement boundaries; a piece whose text has not
// changed reuses its subtree from the last parse (moved to its new offset), so an edit re-reads
// only the statement it is in.

export type Node = { type: string; from: number; to: number; name?: string; children: Node[] };

/** An open container while parsing. */
type Frame = { node: Node; close: string; stmt: Node | null; kind: string; head?: boolean };

const KEYWORD_BEFORE_REGEX = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await']);
const BLOCK_KEYWORDS = new Set(['else', 'try', 'finally', 'do']);
const NOT_CALLS = /^(if|for|while|switch|catch|return|typeof)$/;

/**
 * @param base offset added to every position
 * @returns the root, type 'program'
 */
export function parseJs(text: string, base = 0): Node {
  const root: Node = { type: 'program', from: base, to: base + text.length, children: [] };
  const stack: Frame[] = [{ node: root, close: '', stmt: null, kind: 'program' }];
  /** recent significant tokens */
  const recent: { t: string; v: string; at: number }[] = [];
  const push = (t: string, v: string, at: number) => { recent.push({ t, v, at }); if (recent.length > 24) recent.shift(); };
  const last = (k = 1) => recent[recent.length - k];
  const n = text.length;
  let i = 0;
  let lineHadCode = false;

  const top = () => stack[stack.length - 1];
  /** Starts a statement in the current container if none is open. */
  const stmtAt = (at: number) => {
    const f = top();
    if (!/^(program|block|class-body|case|switch-body)$/.test(f.kind) || f.stmt || f.head) return; // "case x:" is not a statement
    if (f.kind === 'switch-body') return; // a switch body holds case clauses
    f.stmt = { type: 'statement', from: base + at, to: base + at, children: [] };
    f.node.children.push(f.stmt);
  };
  const endStmt = (at: number) => { const f = top(); if (f.stmt) { f.stmt.to = base + at; f.stmt = null; } };
  /** The node new children go into: the open statement, else the container. */
  const holder = () => top().stmt ?? top().node;
  const regexAllowed = () => {
    const p = last();
    if (!p) return true;
    if (p.t === 'id') return KEYWORD_BEFORE_REGEX.has(p.v);
    if (p.t === 'num' || p.t === 'str') return false;
    return !/^[)\]}]$/.test(p.v);
  };
  /** Name and kind of a function whose body opens now ("{" after ")" or "=>"). */
  const functionHead = () => {
    const r = recent;
    let k = r.length - 1;
    const arrow = r[k]?.v === '=>';
    if (arrow) k--;
    // Back over the parameter list ( … ) or a single parameter.
    if (r[k]?.v === ')') { let d = 0; for (; k >= 0; k--) { if (r[k].v === ')') d++; else if (r[k].v === '(' && --d === 0) break; } k--; }
    else if (arrow && r[k]?.t === 'id') k--;
    if (k >= 0 && r[k]?.v === 'async') k--;
    if (r[k]?.t === 'id' && r[k - 1]?.v === 'function') return { name: r[k].v, type: 'function' };
    if (r[k]?.v === 'function') return { name: r[k - 2]?.t === 'id' && (r[k - 1]?.v === '=' || r[k - 1]?.v === ':') ? r[k - 2].v : '', type: 'function' };
    if (arrow) {
      if ((r[k]?.v === '=' || r[k]?.v === ':') && r[k - 1]?.t === 'id') return { name: r[k - 1].v, type: 'function' };
      return { name: '', type: 'function' };
    }
    // name(…) { — a method (in a class or an object), unless it is if / for / while / switch / catch.
    if (r[k]?.t === 'id' && !/^(if|for|while|switch|catch|with)$/.test(r[k].v)) return { name: r[k].v, type: 'method' };
    return null;
  };
  const open = (kind: string, close: string, type = kind, name?: string) => {
    stmtAt(i);
    const node: Node = { type, from: base + i, to: base + i, children: [] };
    if (name !== undefined) node.name = name;
    holder().children.push(node);
    stack.push({ node, close, stmt: null, kind });
  };

  while (i < n) {
    const c = text[i];
    // Inside a template literal everything is text (line breaks and "//" too) until a backtick or "${".
    if (top().kind === 'template') {
      if (c === '\\') { i += 2; continue; }
      if (c === '`') { const f = stack.pop() as Frame; f.node.to = base + i + 1; push('str', '', i); i++; continue; }
      if (c === '$' && text[i + 1] === '{') { i++; open('subst', '}', 'block'); i++; continue; }
      i++;
      continue;
    }
    if (c === '\n') {
      // A statement ends at a line break unless the line ended mid-expression or the next line goes on with it.
      const f = top();
      if (f.stmt && lineHadCode) {
        const p = last();
        let j = i + 1;
        while (j < n && /\s/.test(text[j])) j++;
        const next = text[j] ?? '';
        const goesOn = (p && /^(,|\.|\?|:|=>|=|\+|-|\*|\/|%|&&|\|\||\?\?|\(|\[|\{|<|>|!|&|\|)$/.test(p.v)) || /^[.?:+\-*/%&|=,)\]]/.test(next) || (p?.t === 'id' && /^(return|throw|new|typeof|await|yield|extends)$/.test(p.v));
        if (!goesOn) endStmt(i);
      }
      lineHadCode = false;
      i++;
      continue;
    }
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    lineHadCode = true;
    // Comments.
    if (c === '/' && text[i + 1] === '/') { const e = text.indexOf('\n', i); i = e < 0 ? n : e; continue; }
    if (c === '/' && text[i + 1] === '*') {
      const e = text.indexOf('*/', i + 2), end = e < 0 ? n : e + 2;
      if (text.lastIndexOf('\n', end) > i) holder().children.push({ type: 'comment', from: base + i, to: base + end, children: [] });
      i = end;
      continue;
    }
    // Strings (end at the line's end when unterminated: JSX text like "don't" must not run on).
    if (c === '"' || c === "'") {
      stmtAt(i);
      let j = i + 1;
      for (; j < n && text[j] !== c && text[j] !== '\n'; j++) if (text[j] === '\\') j++;
      push('str', '', i);
      i = text[j] === '\n' ? j : j + 1;
      continue;
    }
    if (c === '`') { open('template', '`', 'template'); i++; continue; }
    if (c === '/' && regexAllowed()) {
      stmtAt(i);
      let j = i + 1, cls = false;
      for (; j < n && text[j] !== '\n'; j++) {
        if (text[j] === '\\') { j++; continue; }
        if (text[j] === '[') cls = true; else if (text[j] === ']') cls = false;
        else if (text[j] === '/' && !cls) break;
      }
      j++;
      while (/[a-z]/i.test(text[j] ?? '')) j++;
      push('str', '', i);
      i = j;
      continue;
    }
    // Words and numbers.
    const w = /^[\p{L}_$][\p{L}\p{N}_$]*|^\d[\w.]*/u.exec(text.slice(i, i + 80));
    if (w) {
      const word = w[0], isNum = /^\d/.test(word);
      const f = top();
      // case / default clauses inside a switch body.
      if (!isNum && (word === 'case' || word === 'default') && (f.kind === 'switch-body' || f.kind === 'case')) {
        if (f.kind === 'case') { endStmt(i); const g = stack.pop() as Frame; g.node.to = base + lastEnd(text, i); }
        open('case', '', 'case', word === 'default' ? 'default' : '');
        top().head = true;
      } else stmtAt(i);
      push(isNum ? 'num' : 'id', word, i);
      i += word.length;
      continue;
    }
    // Punctuation.
    const op = /^(=>|\?\?|\?\.|&&|\|\||===|!==|==|!=|<=|>=|\.\.\.|[^\s\w])/.exec(text.slice(i, i + 3))?.[0] ?? c;
    if (op === ';') { push('p', ';', i); i++; endStmt(i); continue; }
    // The ":" that ends "case x" / "default": statements of the clause start after it.
    if (op === ':' && top().head) { top().head = false; push('p', ':', i); i++; continue; }
    if (op === '{' || op === '(' || op === '[') {
      const p = last();
      if (op === '{') {
        const fn = (p?.v === ')' || p?.v === '=>') ? functionHead() : null;
        const sw = p?.v === ')' && (() => { let d = 0, k = recent.length - 1; for (; k >= 0; k--) { if (recent[k].v === ')') d++; else if (recent[k].v === '(' && --d === 0) break; } return recent[k - 1]?.v === 'switch'; })();
        const nearClass = recent.slice(-6).some((x) => x.v === 'class') && p?.v !== ')' && p?.v !== '=';
        if (sw) open('switch-body', '}', 'block');
        else if (fn) open('block', '}', fn.type, fn.name);
        else if (nearClass) {
          const r = recent.slice(-6), at = r.findIndex((x) => x.v === 'class');
          open('class-body', '}', 'class', r[at + 1]?.t === 'id' && r[at + 1].v !== 'extends' ? r[at + 1].v : '');
        } else if (!p || BLOCK_KEYWORDS.has(p.v) || p.v === ')' || /^[;{}]$/.test(p.v)) open('block', '}', 'block');
        else open('object', '}', 'object');
      } else if (op === '(') {
        const isCall = !!p && ((p.t === 'id' && (!NOT_CALLS.test(p.v) || last(2)?.v === '.' || last(2)?.v === '?.')) || p.v === ')' || p.v === ']');
        open('paren', ')', isCall ? 'call' : 'paren');
      } else open('bracket', ']', p && (p.t === 'id' || p.v === ')' || p.v === ']') ? 'index' : 'array');
      push('p', op, i);
      i++;
      continue;
    }
    if (op === '}' || op === ')' || op === ']') {
      // Close up to the matching opener (a missing closer inside is forgiven).
      for (let k = stack.length - 1; k > 0; k--) {
        if (stack[k].close === op) {
          while (stack.length > k) {
            const f = stack.pop() as Frame;
            if (f.stmt) f.stmt.to = base + lastEnd(text, i);
            f.node.to = f.kind === 'case' ? base + lastEnd(text, i) : base + i + 1;
          }
          break;
        }
      }
      push('p', op, i);
      i++;
      continue;
    }
    stmtAt(i);
    push('p', op, i);
    i += op.length;
  }
  while (stack.length > 1) { const f = stack.pop() as Frame; if (f.stmt) f.stmt.to = base + n; f.node.to = base + n; }
  if (top().stmt) (top().stmt as Node).to = base + n;
  return root;
}

/** End of the last non-space character before i. */
function lastEnd(t: string, i: number) { let j = i; while (j > 0 && /\s/.test(t[j - 1])) j--; return j; }

/** Every node, depth first. */
export function walk(node: Node, fn: (n: Node, depth: number) => void, depth = 0) {
  fn(node, depth);
  for (const c of node.children) walk(c, fn, depth + 1);
}

/** Nodes containing [from, to), outermost first. */
export function nodesAround(root: Node, from: number, to: number): Node[] {
  const out: Node[] = [];
  let cur = root;
  for (;;) {
    out.push(cur);
    const next = cur.children.find((c) => c.from <= from && to <= c.to);
    if (!next || (next.from === cur.from && next.to === cur.to && !next.children.length)) return out;
    cur = next;
  }
}

/** Functions, methods and classes with their depth (an outline). */
export function outline(root: Node): { type: string; name: string; from: number; to: number; depth: number }[] {
  const out: { type: string; name: string; from: number; to: number; depth: number }[] = [];
  const visit = (n: Node, depth: number) => {
    const named = (n.type === 'function' || n.type === 'method' || n.type === 'class') && !!n.name;
    if (named) out.push({ type: n.type, name: n.name as string, from: n.from, to: n.to, depth });
    for (const c of n.children) visit(c, depth + (named ? 1 : 0));
  };
  visit(root, 0);
  return out;
}

/**
 * Incremental parsing for a document: the text is cut where a blank line is followed by a line
 * starting at column 0 and the brackets are balanced; unchanged pieces keep their subtrees.
 */
export class JsTree {
  /** piece text → its tree (offsets from 0) */
  pieces: Map<string, Node>;
  last: { text: string; tree: Node } | null;
  reused: number;
  parsed: number;
  constructor() {
    this.pieces = new Map();
    this.last = null;
    this.reused = 0;
    this.parsed = 0;
  }
  tree(text: string): Node {
    if (this.last?.text === text) return this.last.tree;
    const root: Node = { type: 'program', from: 0, to: text.length, children: [] };
    const next = new Map<string, Node>();
    this.reused = 0; this.parsed = 0;
    let at = 0, depth = 0;
    const take = (end: number) => {
      if (end <= at) return;
      const piece = text.slice(at, end);
      let t = this.pieces.get(piece);
      if (t) this.reused++; else { t = parseJs(piece); this.parsed++; }
      next.set(piece, t);
      for (const c of t.children) root.children.push(at ? shift(c, at) : c);
      at = end;
    };
    // Cut points: a blank line, then a line that starts at column 0, with no bracket open (a
    // rough count that skips strings and comments line by line is enough to choose cuts).
    let pos = 0, blank = false;
    for (const line of text.split('\n')) {
      if (!line.trim()) blank = true;
      else {
        if (blank && depth <= 0 && /^[^\s})\]]/.test(line)) take(pos);
        blank = false;
        depth += bracketDelta(line);
      }
      pos += line.length + 1;
    }
    take(text.length);
    this.pieces = next;
    this.last = { text, tree: root };
    return root;
  }
}

/** Opened minus closed brackets on a line, outside strings and comments (rough). */
function bracketDelta(line: string) {
  let d = 0;
  const s = line.replace(/\/\/.*$|\/\*.*?\*\/|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/g, '');
  for (const ch of s) { if (ch === '{' || ch === '(' || ch === '[') d++; else if (ch === '}' || ch === ')' || ch === ']') d--; }
  return d;
}

/** A node moved by d (a new object: cached subtrees stay at offset 0). */
function shift(n: Node, d: number): Node {
  return { ...n, from: n.from + d, to: n.to + d, children: n.children.map((c) => shift(c, d)) };
}
