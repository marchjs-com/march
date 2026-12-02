// Lazy highlighter: tokenizer state before each line is computed only as far
// as someone asks. After an edit, states below are recomputed on demand and
// the old (shifted) states are reused as soon as they agree again.
import { lruSet, spliceArray } from '../text/unicode.ts';
import type { Doc } from '../text/doc.ts';

/** What the highlighter reads of a document: its lines (a worker passes plain lines). */
export type LineSource = Pick<Doc, 'line' | 'lineCount'>;
import type { Language, Token } from './registry.ts';

export type LineTokens = { tokens: Token[]; end: string };

/** Lines of tokenizer state the page works out itself; further than this goes to the worker. */
const FAR = 3000;

export class Highlighter {
  doc: LineSource;
  lang: Language;
  cache: Map<string, LineTokens>;
  bracketColors: boolean;
  /** state before line i */
  states: (string | null)[];
  validTo: number;
  staleFrom: number;
  staleValidTo: number;
  /** asks a worker for the states up to a far line */
  far: ((upTo: number) => void) | null;
  constructor(doc: LineSource, lang: Language) {
    this.doc = doc;
    this.lang = lang;
    this.cache = new Map();
    /** Colour brackets by nesting depth (the depth travels with the state: "<lang state><depth>"). */
    this.bracketColors = false;
    this.states = [];
    this.validTo = 0;
    this.staleFrom = -1;
    this.staleValidTo = -1;
    this.far = null;
    this.reset();
  }
  reset() {
    this.states = new Array(this.doc.lineCount).fill(null);
    this.states[0] = this.bracketColors ? this.lang.initialState + '' + '0' : this.lang.initialState;
    this.validTo = 0;      // states[0..validTo] are correct
    this.staleFrom = -1;   // from here on, states are old values that may still be right
    this.staleValidTo = -1; // ...up to here
  }
  setLanguage(lang: Language) { this.lang = lang; this.cache.clear(); this.reset(); }
  setBracketColors(on: boolean) { if (on !== this.bracketColors) { this.bracketColors = on; this.cache.clear(); this.reset(); } }

  stateBefore(i: number): string {
    if (i <= this.validTo) return (this.states[i] as string);
    // A language without state (plain text): every line starts the same.
    if (this.lang.stateless && !this.bracketColors) return (this.states[0] as string);
    // Far below what is known (a jump to the end of a big file): the worker works the chain out;
    // meanwhile the line is coloured as if it started fresh (right for nearly all code).
    if (this.far && i - this.validTo > FAR && !(this.staleFrom >= 0 && this.staleFrom - this.validTo < FAR)) {
      this.far(i);
      return (this.states[0] as string);
    }
    const doc = this.doc;
    for (let j = this.validTo; j < i; j++) {
      // Only the end state is needed: tokenized directly, not through the line cache (building
      // its keys for every line cost seconds on a 500 000-line file).
      const st = (this.states[j] as string);
      const text = doc.line(j);
      const end = this.bracketColors ? this.withBrackets(text, st).end : this.lang.tokenize(text, st).end;
      if (this.staleFrom >= 0 && j + 1 >= this.staleFrom && j + 1 <= this.staleValidTo && this.states[j + 1] === end) {
        // The old states agree again: everything up to the old valid line is right.
        this.validTo = this.staleValidTo;
        this.staleFrom = -1;
        if (i <= this.validTo) return (this.states[i] as string);
        j = this.validTo - 1;
        continue;
      }
      this.states[j + 1] = end;
      this.validTo = j + 1;
    }
    return (this.states[i] as string);
  }
  /**
   * States worked out elsewhere (the worker), from line 0: taken as far as they go.
   */
  adopt(states: string[]) {
    const last = states.length - 1;
    if (last <= this.validTo) return false;
    for (let j = this.validTo + 1; j <= last; j++) this.states[j] = states[j];
    this.validTo = last;
    if (this.staleFrom >= 0 && this.staleFrom <= last) this.staleFrom = -1;
    return true;
  }
  tokensWith(text: string, state: string): LineTokens {
    const key = this.lang.name + '\u0001' + state + '\u0000' + text;
    let t = this.cache.get(key);
    if (!t) { t = this.bracketColors ? this.withBrackets(text, state) : this.lang.tokenize(text, state); lruSet(this.cache, key, t, 6000); }
    return t;
  }
  /**
   * Language tokens plus bracket tokens (b1/b2/b3 by depth) for brackets in
   * plain code (not in strings, comments or regexes).
   */
  withBrackets(text: string, state: string): LineTokens {
    const cut = state.lastIndexOf('');
    const langState = cut < 0 ? state : state.slice(0, cut);
    let depth = cut < 0 ? 0 : Number(state.slice(cut + 1)) || 0;
    const r = this.lang.tokenize(text, langState);
    const pairs = this.lang.brackets ?? '()[]{}';
    const out: Token[] = [];
    let ti = 0;
    for (let i = 0; i < text.length; i++) {
      while (ti < r.tokens.length && r.tokens[ti].to <= i) out.push(r.tokens[ti++]);
      const inTok = ti < r.tokens.length && r.tokens[ti].from <= i;
      const ch = text[i], k = pairs.indexOf(ch);
      if (inTok || k < 0) continue;
      if (k % 2 === 0) { out.push({ from: i, to: i + 1, c: 'b' + ((depth % 3) + 1) }); depth++; }
      else { depth = Math.max(0, depth - 1); out.push({ from: i, to: i + 1, c: 'b' + ((depth % 3) + 1) }); }
    }
    while (ti < r.tokens.length) out.push(r.tokens[ti++]);
    out.sort((a, b) => a.from - b.from);
    return { tokens: out, end: r.end + '' + depth };
  }
  tokens(i: number) { return this.tokensWith(this.doc.line(i), this.stateBefore(i)); }

  /** Lines [line, line+removed) were replaced by `added` lines. */
  splice(line: number, removed: number, added: number) {
    const oldValid = this.validTo;
    // states[line] is unchanged; the states inside the replaced block become
    // unknown; the old state before the following line moves to line+added.
    this.states = spliceArray(this.states, line + 1, removed - 1, new Array(added - 1).fill(null));
    const shift = added - removed;
    if (oldValid >= line + removed) {
      this.staleFrom = line + added;
      this.staleValidTo = oldValid + shift;
    } else this.staleFrom = -1;
    this.validTo = Math.min(oldValid, line);
  }
}
