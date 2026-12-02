// Design tokens: the theme's CSS variables (the page's :root variables, or themeTokens given by
// the app — a March theme, say) offered where a variable is written. After "var(--" the
// completion lists them with their value and a colour swatch; F1 › "Tema token'ı ekle" opens a
// palette of all of them grouped by name, and picking one writes var(--name) at the caret.
import { quickPick } from '../view/panels.ts';
import type { Editor } from '../editor.ts';
import type { CompletionSource } from './complete/sources.ts';

let pageCache: { at: number, tokens: Map<string, string> } | null = null;

/** Variables set on :root / html by the page's own style sheets (cached for a few seconds). */
export function pageTokens(): Map<string, string> {
  if (pageCache && performance.now() - pageCache.at < 5000) return pageCache.tokens;
  const out = new Map<string, string>();
  const walk = (rules: CSSRuleList) => {
    for (const r of rules) {
      if ((r as CSSGroupingRule).cssRules && !(r instanceof CSSStyleRule)) { walk((r as CSSGroupingRule).cssRules); continue; }
      if (!(r instanceof CSSStyleRule) || !/(^|,)\s*(:root|html)\b/.test(r.selectorText)) continue;
      for (let i = 0; i < r.style.length; i++) {
        const name = r.style[i];
        if (name.startsWith('--') && !name.startsWith('--ce-') && !out.has(name)) out.set(name, r.style.getPropertyValue(name).trim());
      }
    }
  };
  for (const sheet of document.styleSheets) { try { walk(sheet.cssRules); } catch { /* another site's sheet */ } }
  pageCache = { at: performance.now(), tokens: out };
  return out;
}

/** Tokens for an editor: the app's (themeTokens) first, then the page's. */
export function tokensFor(ed: Editor): Map<string, string> {
  const out = new Map<string, string>();
  for (const [k, v] of Object.entries(ed.options.themeTokens ?? {})) out.set(k.startsWith('--') ? k : '--' + k, v);
  if (ed.options.pageTokens) for (const [k, v] of pageTokens()) if (!out.has(k)) out.set(k, v);
  return out;
}

/** A value that is a colour (for a swatch). */
const isColor = (v: string) => /^(#[0-9a-f]{3,8}|rgba?\(|hsla?\(|oklch\(|oklab\(|color-mix\(|[a-z]+$)/i.test(v.trim()) && (typeof CSS === 'undefined' || CSS.supports('color', v));

/** Completion after "var(--". */
export const tokenSource: CompletionSource = {
  id: 'design-tokens',
  triggerCharacters: ['-'],
  inStrings: true,
  complete(ctx) {
    const before = ctx.lineText.slice(0, ctx.col);
    const m = /var\(\s*(--[\w-]*)$/.exec(before);
    if (!m) return null;
    const tokens = tokensFor(ctx.editor);
    if (!tokens.size) return null;
    // The part of "--name" already typed that the completion does not replace (the dashes in JavaScript).
    const lead = m[1].slice(0, m[1].length - ctx.prefix.length);
    return [...tokens].map(([name, value]) => ({
      label: name, insert: name.slice(lead.length), filterText: name.slice(lead.length), detail: value,
      kind: (isColor(value) ? 'color' : 'value') as 'color' | 'value', swatch: isColor(value) ? value : undefined,
      // The app's theme first, then what the page happens to define.
      boost: ctx.editor.options.themeTokens && name in ctx.editor.options.themeTokens ? 8 : 3,
    }));
  },
};

/** F1 › "Tema token'ı ekle": all tokens, picked one goes in as var(--name). */
export function pickToken(ed: Editor): boolean {
  const tokens = tokensFor(ed);
  if (!tokens.size) { ed.toast(ed.phrases.tokensNone); return false; }
  quickPick(ed, {
    placeholder: ed.phrases.tokensPick,
    items: [...tokens].map(([name, value]) => ({
      label: name, hint: value, filterText: name + ' ' + value, swatch: isColor(value) ? value : undefined,
      run: () => {
        const r = ed.mainRange, f = Math.min(r.anchor, r.head), t = Math.max(r.anchor, r.head);
        // Inside "var(" already: only the name.
        const before = ed.doc.slice(Math.max(0, f - 4), f), text = /var\($/.test(before) ? name + ')' : `var(${name})`;
        ed.dispatch({ changes: [{ from: f, to: t, insert: text }], selection: { ranges: [{ anchor: f + text.length, head: f + text.length }] }, kind: 'input' });
        ed.focus();
      },
    })),
  });
  return true;
}
