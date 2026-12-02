// Completion sources. A source is {id, triggerCharacters?, complete(ctx)} and
// may return items or a Promise of items (an LSP adapter, a server…). The
// built-in ones need no language server: words in the document, the
// language's keywords and its snippets.
import type { Editor } from '../../editor.ts';

export type ItemKind = 'keyword' | 'word' | 'snippet' | 'function' | 'method' | 'property' | 'variable' | 'class' | 'component' | 'module' | 'value' | 'color' | 'unit' | 'text';

/**
 * swatch: a CSS colour shown as the item's icon (design tokens, colour values).
 * insert: text to insert (default label); snippet: snippet body with $1/${1:x}/$0.
 */
export interface CompletionItem {
  label: string;
  kind?: ItemKind;
  detail?: string;
  doc?: string;
  insert?: string;
  snippet?: string;
  boost?: number;
  filterText?: string;
  swatch?: string;
}

export interface CompletionContext {
  editor: Editor;
  pos: number;
  line: number;
  col: number;
  lineText: string;
  prefix: string;
  explicit: boolean;
  triggerCharacter: string | null;
  signal: AbortSignal;
}

/**
 * inStrings: the source knows the values a string can take (a language server and literal types),
 * so it is still asked while typing inside quotes; word, keyword and snippet sources are not.
 */
export interface CompletionSource {
  id: string;
  triggerCharacters?: string[];
  inStrings?: boolean;
  complete: (ctx: CompletionContext) => CompletionItem[] | Promise<CompletionItem[]> | null;
}

const WORD_RE = /[\p{L}_$][\p{L}\p{N}_$-]{2,}/gu;

/** Identifiers in the document near the caret (bounded so large files stay fast). */
export const wordSource: CompletionSource = {
  id: 'words',
  complete(ctx) {
    const ed = ctx.editor;
    if (!ed.options.wordCompletion) return [];
    const n = ed.doc.lineCount;
    const from = Math.max(0, ctx.line - 1500), to = Math.min(n, ctx.line + 1500);
    const isCss = ed.lang.name === 'css';
    const seen = new Map<string, number>();
    for (let i = from; i < to; i++) {
      const text = ed.doc.line(i);
      WORD_RE.lastIndex = 0;
      for (let m: RegExpExecArray | null; (m = WORD_RE.exec(text)); ) {
        let w = m[0];
        if (!isCss) w = w.replace(/-+$/, '').split('-')[0];
        if (w.length < 3) continue;
        // Skip the word being typed itself.
        if (i === ctx.line && m.index <= ctx.col && ctx.col <= m.index + m[0].length) continue;
        seen.set(w, Math.max(seen.get(w) ?? 0, 1 - Math.abs(i - ctx.line) / 3000));
      }
    }
    return [...seen].map(([label, near]) => ({ label, kind: 'word', boost: near }));
  },
};

/** The language's keywords (CSS: property names). */
export const keywordSource: CompletionSource = {
  id: 'keywords',
  complete(ctx) {
    const lang = ctx.editor.lang;
    return (lang.keywords ?? []).map((k) => ({ label: k, kind: lang.name === 'css' ? 'property' : 'keyword', boost: 0.5 }));
  },
};

/** The language's snippets. */
export const snippetSource: CompletionSource = {
  id: 'snippets',
  complete(ctx) {
    if (!ctx.editor.options.snippets) return [];
    return (ctx.editor.lang.snippets ?? []).map((s) => ({ label: s.label, kind: 'snippet', detail: s.detail, snippet: s.body, doc: s.body, boost: 0.8 }));
  },
};

export const builtInSources: CompletionSource[] = [snippetSource, keywordSource, wordSource];
