// TextMate grammars (.tmLanguage.json: the format of VS Code, Sublime Text and GitHub) as editor
// languages: `textmateLanguage(grammar)` gives a Language the registry takes like any other.
//
// What is supported: match rules, begin/end and begin/while blocks, captures / beginCaptures /
// endCaptures (with nested patterns in a capture), contentName, include of #repository items,
// $self and $base, back-references from begin in end and while (\1), applyEndPatternLast.
// Rules of other grammars (include "source.css") come from grammars added with `addGrammar`;
// missing ones are skipped.
//
// The grammars are written for Oniguruma regular expressions; they are turned into JavaScript ones:
// (?x) extended mode, \h \H \A \z \Z \G, possessive quantifiers (*+ ++ ?+) and atomic groups as
// plain ones, inline (?i) at the start as a flag, POSIX classes ([[:alpha:]]), \p{…} names. A rule
// whose expression still does not compile is left out (`unsupported` counts them).
//
// Scopes become the editor's token classes (comment → c, string → s, keyword / storage → k, …);
// themes colour those classes (VS Code themes are read by theme.js).

import type { Language, Token } from './registry.ts';

/** A rule as written in the grammar JSON. */
export interface RawRule {
  match?: string;
  begin?: string;
  end?: string;
  while?: string;
  name?: string;
  contentName?: string;
  captures?: Record<string, RawRule>;
  beginCaptures?: Record<string, RawRule>;
  endCaptures?: Record<string, RawRule>;
  whileCaptures?: Record<string, RawRule>;
  patterns?: RawRule[];
  include?: string;
  repository?: Record<string, RawRule>;
  applyEndPatternLast?: boolean | number;
}
export type Grammar = RawRule & { scopeName: string; fileTypes?: string[]; name?: string };
/** A rule with its expressions compiled. */
export interface Rule {
  id: number;
  name?: string;
  contentName?: string;
  match?: RegExp | null;
  begin?: RegExp | null;
  endSrc?: string;
  whileSrc?: string;
  endHasBackref?: boolean;
  end?: RegExp | null;
  whileRe?: RegExp | null;
  captures?: Record<string, Rule>;
  beginCaptures?: Record<string, Rule>;
  endCaptures?: Record<string, Rule>;
  patterns: Rule[];
  endLast: boolean;
  raw: RawRule;
  resolved: boolean;
  /** the grammar whose repository and $self the rule sees */
  g?: Grammar;
}

/* ------------------------------------------------------------ Oniguruma → JavaScript */

const POSIX: Record<string, string> = {
  alpha: 'a-zA-Z', digit: '0-9', alnum: 'a-zA-Z0-9', upper: 'A-Z', lower: 'a-z', space: '\\s', xdigit: '0-9A-Fa-f',
  punct: '!-\\/:-@\\[-`{-~', word: '\\w', blank: ' \\t', cntrl: '\\x00-\\x1f\\x7f', print: '\\x20-\\x7e', graph: '\\x21-\\x7e',
};

/**
 * An Oniguruma expression as a JavaScript one, or null. `\G` is reported: such a rule may only
 * match where the previous match ended.
 */
export function convertRegex(src: string): { re: RegExp; anchored: boolean } | null {
  let s = src, flags = 'dg';
  // (?x): whitespace and # comments are not part of the pattern (outside classes).
  if (/^\(\?[a-z]*x[a-z]*\)/.test(s)) s = stripExtended(s.replace(/^\(\?([a-z]*)\)/, (_, f) => (f.replace('x', '') ? `(?${f.replace('x', '')})` : '')));
  // Leading inline flags: (?i) becomes the i flag.
  const lead = /^\(\?([imsx]+)\)/.exec(s);
  if (lead) { if (lead[1].includes('i')) flags += 'i'; s = s.slice(lead[0].length); }
  const anchored = s.includes('\\G');
  let out = '', inClass = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\\') {
      const n = s[i + 1];
      if (n === 'h') { out += inClass ? '0-9a-fA-F' : '[0-9a-fA-F]'; i++; continue; }
      if (n === 'H') { out += '[^0-9a-fA-F]'; i++; continue; }
      if (n === 'A' || n === 'G') { out += inClass ? '' : (n === 'A' ? '^' : ''); i++; continue; }
      if (n === 'z' || n === 'Z') { out += '$'; i++; continue; }
      if (n === 'p' && s[i + 2] === '{') { const e = s.indexOf('}', i); out += s.slice(i, e + 1); flags.includes('u') || (flags += 'u'); i = e; continue; }
      out += c + (n ?? ''); i++; continue;
    }
    if (inClass && c === '[' && s[i + 1] === ':') {
      const e = s.indexOf(':]', i);
      const name = s.slice(i + 2, e).replace(/^\^/, '');
      if (e > 0 && POSIX[name]) { out += POSIX[name]; i = e + 1; continue; }
    }
    if (c === '[') { inClass++; out += c; if (s[i + 1] === '^') { out += '^'; i++; } if (s[i + 1] === ']') { out += '\\]'; i++; } continue; }
    if (c === ']' && inClass) { inClass--; out += c; continue; }
    if (!inClass) {
      // Possessive quantifiers: the "+" after a quantifier goes.
      if (c === '+' && /[*+?}]/.test(out[out.length - 1] ?? '') && !out.endsWith('\\+') && !out.endsWith('\\*') && !out.endsWith('\\?')) continue;
      // Atomic group (?>…) as a plain group; inline flags in the middle are dropped.
      if (c === '(' && s[i + 1] === '?' && s[i + 2] === '>') { out += '(?:'; i += 2; continue; }
      if (c === '(' && s[i + 1] === '?' && /[imsx-]/.test(s[i + 2] ?? '')) {
        const m = /^\(\?[imsx-]+(:|\))/.exec(s.slice(i));
        if (m) { if (m[1] === ':') out += '(?:'; i += m[0].length - 1; continue; }
      }
    }
    out += c;
  }
  // Unicode mode is needed for \p{…} but refuses escapes Oniguruma allows (\-, \/ …): both are tried.
  for (const f of flags.includes('u') ? [flags, flags.replace('u', '')] : [flags, flags + 'u']) {
    try { return { re: new RegExp(out, f), anchored }; } catch { /* next */ }
  }
  return null;
}
/** (?x) mode: whitespace and comments out, except inside classes and escapes. */
function stripExtended(s: string): string {
  let out = '', inClass = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\\') { out += c + (s[i + 1] ?? ''); i++; continue; }
    if (inClass) { if (c === ']') inClass = false; out += c; continue; }
    if (c === '[') { inClass = true; out += c; continue; }
    if (/\s/.test(c)) continue;
    if (c === '#') { while (i < s.length && s[i] !== '\n') i++; continue; }
    out += c;
  }
  return out;
}

/* ------------------------------------------------------------ scopes → classes */

/** Most specific first: the first prefix that matches a scope gives its class. */
const SCOPE_CLASSES: [string, string][] = [
  ['comment', 'c'], ['string.regexp', 'r'], ['string', 's'], ['constant.numeric', 'n'], ['constant.character.escape', 's'],
  ['constant.language', 'k'], ['constant', 'n'], ['keyword.operator', ''], ['keyword', 'k'], ['storage', 'k'],
  ['entity.name.tag', 't'], ['entity.other.attribute-name', 'a'], ['entity.name.function', 'f'], ['support.function', 'f'],
  ['meta.function-call', 'f'], ['support.type.property-name', 'p'], ['entity.name.type', 'y'], ['entity.name.class', 'y'], ['support.type', 'y'], ['support.class', 'y'],
  ['entity.other.inherited-class', 'y'], ['variable.other.property', 'p'], ['meta.object-literal.key', 'p'],
  ['variable.parameter', ''], ['markup.heading', 'k'], ['markup.bold', 'k'], ['markup.italic', 's'], ['markup.inline.raw', 's'], ['markup.underline.link', 's'],
  ['invalid', 'k'],
];
/** Class of a scope stack (innermost scope that has one wins). */
export function classOf(scopes: string[]): string {
  for (let i = scopes.length - 1; i >= 0; i--) {
    for (const part of scopes[i].split(' ')) {
      for (const [prefix, cls] of SCOPE_CLASSES) if (part === prefix || part.startsWith(prefix + '.')) return cls;
    }
  }
  return '';
}

/* ------------------------------------------------------------ compiled grammar */

/** Other grammars, for include "source.x". */
const grammars = new Map<string, Grammar>();
/** Makes a grammar available to the includes of the others ("source.css" inside HTML). */
export function addGrammar(g: Grammar) { grammars.set(g.scopeName, g); }

export class Compiled {
  g: Grammar;
  rules: Rule[];
  unsupported: number;
  byRaw: Map<RawRule, Rule>;
  /** back-referencing ends, made per begin match */
  dyn: Map<string, RegExp | null>;
  root: Rule;
  constructor(g: Grammar) {
    this.g = g;
    this.rules = [];
    this.unsupported = 0;
    this.byRaw = new Map();
    this.dyn = new Map();
    this.root = this.rule(g, g);
  }
  re(src: string | undefined): RegExp | null {
    if (src === undefined) return null;
    const r = convertRegex(src);
    if (!r) this.unsupported++;
    return r?.re ?? null;
  }
  /**
   * The compiled rule of a raw one; includes are resolved lazily (grammars refer to themselves).
   * @param g grammar whose repository and $self it sees
   */
  rule(raw: RawRule, g: Grammar): Rule {
    let r = this.byRaw.get(raw);
    if (r) return r;
    r = {
      id: this.rules.length, name: raw.name, contentName: raw.contentName, raw, resolved: false,
      match: this.re(raw.match), begin: this.re(raw.begin), endSrc: raw.end, whileSrc: raw.while,
      endHasBackref: /\\\d/.test(raw.end ?? '') || /\\\d/.test(raw.while ?? ''),
      end: raw.end !== undefined && !/\\\d/.test(raw.end) ? this.re(raw.end) : null,
      whileRe: raw.while !== undefined && !/\\\d/.test(raw.while) ? this.re(raw.while) : null,
      patterns: [], endLast: !!raw.applyEndPatternLast,
    };
    this.byRaw.set(raw, r);
    this.rules.push(r);
    r.g = g;
    const caps = (c: Record<string, RawRule> | undefined) => (c ? Object.fromEntries(Object.entries(c).map(([k, v]) => [k, this.rule(v, g)])) : undefined);
    r.captures = caps(raw.captures);
    r.beginCaptures = caps(raw.beginCaptures ?? raw.captures);
    r.endCaptures = caps(raw.endCaptures ?? raw.captures);
    return r;
  }
  /** Sub-rules with includes expanded (once per rule). */
  patterns(r: Rule): Rule[] {
    if (r.resolved) return r.patterns;
    r.resolved = true;
    const g = r.g as Grammar;
    const out: Rule[] = [];
    const seen = new Set<RawRule>();
    const add = (list: RawRule[] | undefined, gg: Grammar): void => {
      for (const p of list ?? []) {
        if (p.include !== undefined) {
          const inc = p.include;
          let target: RawRule | undefined;
          let tg = gg;
          if (inc === '$self' || inc === '$base') { target = inc === '$base' ? this.g : gg; tg = inc === '$base' ? this.g : gg; }
          else if (inc.startsWith('#')) target = gg.repository?.[inc.slice(1)] ?? this.g.repository?.[inc.slice(1)];
          else {
            const [scope, item] = inc.split('#');
            const other = grammars.get(scope);
            if (other) { tg = other; target = item ? other.repository?.[item] : other; }
          }
          if (!target || seen.has(target)) continue;
          seen.add(target);
          // An included rule without match/begin is a list of patterns: flattened.
          if (target.match === undefined && target.begin === undefined) add(target.patterns, tg);
          else out.push(this.rule(target, tg));
          continue;
        }
        if (p.match === undefined && p.begin === undefined && p.patterns) { add(p.patterns, gg); continue; }
        out.push(this.rule(p, gg));
      }
    };
    add(r.raw.patterns, g);
    r.patterns = out;
    return out;
  }
  /** End (or while) expression with the begin's captures put in for \1, \2…. */
  dynamic(src: string, m: RegExpExecArray): RegExp | null {
    const s = src.replace(/\\(\d+)/g, (_, n) => (m[Number(n)] ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (!this.dyn.has(s)) { if (this.dyn.size > 2000) this.dyn.clear(); this.dyn.set(s, this.re(s)); }
    return this.dyn.get(s) ?? null;
  }
}

/* ------------------------------------------------------------ tokenizer */

/** end: the end/while source after back-references (null: the rule's own) */
export type Frame = { rule: number; end: string | null; scopes: string[] };

/**
 * A Language from a TextMate grammar.
 * @param extra editing facts the grammar does not have (comments, brackets…)
 */
export function textmateLanguage(grammar: Grammar, extra: Partial<Language> & { name?: string } = {}): Language & { unsupported: number; grammar: Compiled } {
  addGrammar(grammar);
  const C = new Compiled(grammar);
  const rootScope = grammar.scopeName;
  const stacks = new Map<string, Frame[]>();
  const key = (st: Frame[]) => JSON.stringify(st.map((f) => [f.rule, f.end, f.scopes]));
  const parse = (state: string): Frame[] => {
    if (!state) return [];
    let st = stacks.get(state);
    if (!st) { st = (JSON.parse(state) as [number, string | null, string[]][]).map(([rule, end, scopes]) => ({ rule, end, scopes })); stacks.set(state, st); }
    return st.map((f) => ({ ...f, scopes: f.scopes.slice() }));
  };

  function tokenize(text: string, state: string) {
    const stack = parse(state);
    const tokens: Token[] = [];
    const push = (from: number, to: number, scopes: string[]) => {
      if (to <= from) return;
      const c = classOf(scopes);
      const last = tokens[tokens.length - 1];
      if (last && last.c === c && last.to === from) { last.to = to; return; }
      if (c) tokens.push({ from, to, c });
    };
    const scopesNow = () => [rootScope, ...stack.flatMap((f) => f.scopes)];
    /** Scopes of the captures of a match. */
    const captures = (m: RegExpExecArray, caps: Record<string, Rule> | undefined, base: string[]) => {
      const ind = m.indices;
      if (!caps || !ind) { push(m.index, m.index + m[0].length, base); return; }
      // Group 0 first, then groups by start (nested groups overwrite the parts they cover).
      const marks = new Array(m[0].length).fill(null).map((): string[] => []);
      const keys = Object.keys(caps).map(Number).sort((a, b) => a - b);
      for (const k of keys) {
        const span = ind[k];
        const rule = caps[k];
        if (!span || !rule) continue;
        if (rule.name) for (let i = span[0]; i < span[1]; i++) marks[i - m.index].push(rule.name);
        // A capture with patterns: its text is tokenized with them.
        if (rule.raw.patterns && span[1] > span[0]) {
          const sub = tokenizeInner(text.slice(0, span[1]), span[0], C.patterns(rule), [...base, ...(rule.name ? [rule.name] : [])]);
          for (const t of sub) for (let i = t.from; i < t.to; i++) marks[i - m.index].push(...t.scopes);
        }
      }
      let s = 0;
      for (let i = 1; i <= marks.length; i++) {
        if (i === marks.length || marks[i].join('\u0000') !== marks[s].join('\u0000')) { push(m.index + s, m.index + i, [...base, ...marks[s]]); s = i; }
      }
    };
    /**
     * A capture's text tokenized with its own patterns (match rules only, no blocks across lines).
     */
    function tokenizeInner(t: string, from: number, rules: Rule[], base: string[]): { from: number; to: number; scopes: string[] }[] {
      const out: { from: number; to: number; scopes: string[] }[] = [];
      let pos = from;
      while (pos < t.length) {
        let best: RegExpExecArray | null = null, bestRule: Rule | null = null;
        for (const r of rules) {
          const re = r.match ?? r.begin;
          if (!re) continue;
          re.lastIndex = pos;
          const m = re.exec(t);
          if (m && m.index < t.length && (!best || m.index < best.index)) { best = m; bestRule = r; }
        }
        if (!best || !bestRule) break;
        if (bestRule.name) out.push({ from: best.index, to: best.index + best[0].length, scopes: [bestRule.name] });
        pos = best.index + Math.max(1, best[0].length);
      }
      void base;
      return out;
    }

    // begin/while blocks: each line must match the while expression to stay inside.
    for (let d = 0; d < stack.length; d++) {
      const f = stack[d], r = C.rules[f.rule];
      if (r.whileSrc === undefined) continue;
      const re = f.end !== null ? C.re(f.end) : r.whileRe;
      if (!re) continue;
      re.lastIndex = 0;
      const m = re.exec(text);
      if (!m || m.index !== 0) { stack.length = d; break; }
    }

    let pos = 0, guard = 0;
    while (pos <= text.length && guard++ < 2000) {
      const top = stack[stack.length - 1];
      const topRule = top ? C.rules[top.rule] : C.root;
      const rules = C.patterns(topRule);
      let best: RegExpExecArray | null = null;
      let bestRule: Rule | null = null;
      let isEnd = false;
      // The block's end, then its patterns (or the patterns first when applyEndPatternLast).
      const endRe = top && topRule.endSrc !== undefined ? (top.end !== null ? C.re(top.end) : topRule.end) : null;
      const tryEnd = () => {
        if (!endRe) return;
        endRe.lastIndex = pos;
        const m = endRe.exec(text);
        if (m && (!best || m.index < best.index || (m.index === best.index && !topRule.endLast))) { best = m; bestRule = topRule; isEnd = true; }
      };
      if (!topRule.endLast) tryEnd();
      for (const r of rules) {
        const re = r.match ?? r.begin;
        if (!re) continue;
        re.lastIndex = pos;
        const m = re.exec(text);
        if (m && (!best || m.index < best.index)) { best = m; bestRule = r; isEnd = false; }
        if (best && best.index === pos && !isEnd) break; // nothing can come earlier
      }
      if (topRule.endLast) tryEnd();
      if (!best || !bestRule) { push(pos, text.length, scopesNow()); break; }
      const m: RegExpExecArray = best;
      const r: Rule = bestRule;
      push(pos, m.index, scopesNow());
      const len = m[0].length;
      if (isEnd) {
        const f = stack.pop() as Frame;
        const outer = [rootScope, ...stack.flatMap((x) => x.scopes), ...(r.name ? [r.name] : [])];
        captures(m, r.endCaptures, outer);
        void f;
        pos = m.index + len;
        if (!len && stack.length === 0) { pos++; }
        continue;
      }
      if (r.match) {
        captures(m, r.captures, [...scopesNow(), ...(r.name ? [r.name] : [])]);
        pos = m.index + Math.max(len, 0);
        if (!len) { push(pos, pos + 1, scopesNow()); pos++; }
        continue;
      }
      // begin: a new block on the stack.
      const outer = [...scopesNow(), ...(r.name ? [r.name] : [])];
      captures(m, r.beginCaptures, outer);
      const src = r.endSrc ?? r.whileSrc;
      const end = r.endHasBackref && src !== undefined ? src.replace(/\\(\d+)/g, (_, n) => (m[Number(n)] ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) : null;
      stack.push({ rule: r.id, end, scopes: [...(r.name ? [r.name] : []), ...(r.contentName ? [r.contentName] : [])] });
      pos = m.index + len;
      if (!len) { // a block that begins with nothing: avoid looping on the same place
        const again = guard > 1000;
        if (again) break;
      }
    }
    return { tokens, end: stack.length ? key(stack) : '' };
  }

  return {
    name: extra.name ?? grammar.name?.toLowerCase() ?? rootScope.replace(/^source\.|^text\./, ''),
    initialState: '',
    tokenize,
    brackets: '()[]{}',
    closePairs: { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'" },
    indentAfter: /[{([]\s*$/,
    ...extra,
    /** rules whose expression could not be turned into a JavaScript one (left out) */
    get unsupported() { return C.unsupported; },
    grammar: C,
  };
}
