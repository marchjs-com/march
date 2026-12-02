// Tokenizer states in a worker: the same Highlighter as the page, run over the text the page
// sends, up to the line it needs. Only the states come back (a string per line): the page
// tokenizes the lines it draws itself.
import { Highlighter } from './highlighter.ts';
import { getLanguage } from './registry.ts';
import type { LineSource } from './highlighter.ts';
import './all.ts';

type Req = { id: number; text: string; lang: string; bracketColors: boolean; upTo: number };
type Res = { id: number; states: (string | null)[]; ms: number };
const scope = self as unknown as {
  onmessage: ((e: MessageEvent<Req>) => void) | null;
  postMessage(m: Res): void;
};

scope.onmessage = (e) => {
  const { id, text, lang, bracketColors, upTo } = e.data;
  const lines = text.split('\n');
  const doc: LineSource = { line: (i) => lines[i], lineCount: lines.length };
  const hl = new Highlighter(doc, getLanguage(lang));
  hl.setBracketColors(bracketColors);
  const t0 = performance.now();
  hl.stateBefore(Math.min(upTo, lines.length - 1));
  scope.postMessage({ id, states: hl.states.slice(0, hl.validTo + 1), ms: performance.now() - t0 });
};
