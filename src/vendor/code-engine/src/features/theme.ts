// Themes: a VS Code colour theme (its JSON) becomes the editor's CSS variables, and a theme editor
// changes them live: every colour with a picker, grouped (text, syntax, interface), exported as
// CSS variables or as a VS Code theme again. Themes are plain variable maps on the host element,
// so they also work for several editors on a page.
import type { Editor } from '../editor.ts';
import { setHtml } from '../march-csp.ts';

/** "--ce-bg" → "#1e1e1e" */
export type ThemeVars = Record<string, string>;
/** A token colour rule of a VS Code theme. */
export type VsCodeTokenRule = { scope?: string | string[]; settings?: { foreground?: string; fontStyle?: string } };
/** A VS Code colour theme (the parts used here). */
export type VsCodeTheme = { name?: string; type?: string; colors?: Record<string, string>; tokenColors?: VsCodeTokenRule[] };

/** Editor colours: VS Code key → our variable. */
const UI_MAP: [string, string][] = [
  ['editor.background', '--ce-bg'], ['editor.foreground', '--ce-fg'], ['editorCursor.foreground', '--ce-caret'],
  ['editor.selectionBackground', '--ce-sel'], ['editor.inactiveSelectionBackground', '--ce-sel-blur'], ['editor.lineHighlightBackground', '--ce-curline'],
  ['editorLineNumber.foreground', '--ce-gutter-fg'], ['editorLineNumber.activeForeground', '--ce-gutter-active'], ['editorGutter.background', '--ce-gutter-bg'],
  ['editor.findMatchBackground', '--ce-match-current'], ['editor.findMatchHighlightBackground', '--ce-match'], ['editor.wordHighlightBackground', '--ce-occurrence'],
  ['editorIndentGuide.background', '--ce-guide'], ['editorIndentGuide.activeBackground', '--ce-guide-active'], ['editorWhitespace.foreground', '--ce-ws'],
  ['editorRuler.foreground', '--ce-ruler'], ['editorWidget.background', '--ce-panel-bg'], ['editorWidget.border', '--ce-panel-border'],
  ['focusBorder', '--ce-accent'], ['editorBracketHighlight.foreground1', '--ce-bracket-1'], ['editorBracketHighlight.foreground2', '--ce-bracket-2'],
  ['editorBracketHighlight.foreground3', '--ce-bracket-3'], ['editorError.foreground', '--ce-bad'],
];
/** Syntax colours: our variable → TextMate scopes, most specific first. */
const SCOPES: [string, string[]][] = [
  ['--ce-comment', ['comment']],
  ['--ce-string', ['string']],
  ['--ce-regex', ['string.regexp']],
  ['--ce-keyword', ['keyword.control', 'keyword', 'storage.type', 'storage']],
  ['--ce-number', ['constant.numeric', 'constant']],
  ['--ce-const', ['constant.language', 'variable.other.constant', 'constant']],
  ['--ce-tag', ['entity.name.tag']],
  ['--ce-attr', ['entity.other.attribute-name']],
  ['--ce-func', ['entity.name.function', 'support.function']],
  ['--ce-type', ['entity.name.type', 'support.type', 'entity.name.class', 'support.class']],
  ['--ce-prop', ['variable.other.property', 'support.type.property-name', 'meta.object-literal.key', 'variable.other.object.property']],
  ['--ce-param', ['variable.parameter']],
];

/** Theme variables shown in the editor, by group. */
export const THEME_GROUPS: [string, string[]][] = [
  ['text', ['--ce-bg', '--ce-fg', '--ce-caret', '--ce-sel', '--ce-curline', '--ce-gutter-bg', '--ce-gutter-fg', '--ce-gutter-active']],
  ['syntax', ['--ce-comment', '--ce-string', '--ce-keyword', '--ce-number', '--ce-const', '--ce-func', '--ce-type', '--ce-prop', '--ce-param', '--ce-tag', '--ce-attr', '--ce-regex']],
  ['ui', ['--ce-accent', '--ce-match', '--ce-match-current', '--ce-occurrence', '--ce-guide', '--ce-guide-active', '--ce-bracket-1', '--ce-bracket-2', '--ce-bracket-3', '--ce-panel-bg', '--ce-panel-border', '--ce-bad']],
];

/** VS Code's "#rrggbbaa" (and "#rgb") as CSS. */
const css = (c: string): string => (/^#[0-9a-f]{8}$/i.test(c) ? `rgba(${parseInt(c.slice(1, 3), 16)}, ${parseInt(c.slice(3, 5), 16)}, ${parseInt(c.slice(5, 7), 16)}, ${+(parseInt(c.slice(7, 9), 16) / 255).toFixed(3)})` : c);

/**
  * A VS Code theme (JSON text or object, comments allowed) as editor variables.
 */
export function importVsCodeTheme(theme: string | VsCodeTheme): { name: string; dark: boolean; vars: ThemeVars } {
  const t: VsCodeTheme = typeof theme === 'string' ? JSON.parse(theme.replace(/\/\*[\s\S]*?\*\/|(^|[^:"'])\/\/.*$/gm, '$1').replace(/,(\s*[}\]])/g, '$1')) : theme;
  const vars: ThemeVars = {};
  const colors = t.colors ?? {};
  for (const [k, v] of UI_MAP) if (typeof colors[k] === 'string') vars[v] = css(colors[k]);
  const rules: { scope: string; fg?: string; style?: string }[] = [];
  for (const r of t.tokenColors ?? []) {
    const scopes: string[] = Array.isArray(r.scope) ? r.scope : String(r.scope ?? '').split(',');
    for (const s of scopes) rules.push({ scope: s.trim(), fg: r.settings?.foreground, style: r.settings?.fontStyle });
  }
  // Global foreground (a rule without a scope).
  const global = (t.tokenColors ?? []).find((r) => !r.scope && r.settings?.foreground);
  if (global && !vars['--ce-fg']) vars['--ce-fg'] = css(global.settings?.foreground ?? '');
  for (const [v, wanted] of SCOPES) {
    let best: (typeof rules)[number] | null = null, bestLen = -1;
    for (const w of wanted) {
      for (const r of rules) {
        if (!r.fg) continue;
        // A rule matches when its scope is the wanted one or a prefix of it ("keyword" for "keyword.control").
        if ((w === r.scope || w.startsWith(r.scope + '.')) && r.scope.length > bestLen) { best = r; bestLen = r.scope.length; }
      }
      if (best) break;
    }
    if (best?.fg) vars[v] = css(best.fg);
  }
  const bg = vars['--ce-bg'] ?? '#ffffff';
  const dark = t.type ? t.type !== 'light' && t.type !== 'hcLight' : luminance(bg) < 0.4;
  // Colours the theme leaves out come from its background and text, not from the page's theme.
  const fg = vars['--ce-fg'] ?? (dark ? '#d4d4d4' : '#222222');
  const mix = (c: string, pct: number) => `color-mix(in srgb, ${c} ${pct}%, transparent)`;
  const derived: ThemeVars = {
    '--ce-gutter-bg': bg, '--ce-gutter-fg': mix(fg, 45), '--ce-gutter-active': fg, '--ce-curline': mix(fg, 6), '--ce-panel-bg': bg,
    '--ce-panel-border': mix(fg, 16), '--ce-panel-hover': mix(fg, 8), '--ce-guide': mix(fg, 10), '--ce-guide-active': mix(fg, 28), '--ce-ws': mix(fg, 22),
    '--ce-popup-bg': bg, '--ce-sel': mix(vars['--ce-caret'] ?? '#3878ff', 30), '--ce-sel-blur': mix(fg, 12), '--ce-comment': mix(fg, 55),
  };
  for (const [k, v] of Object.entries(derived)) if (!vars[k]) vars[k] = v;
  return { name: t.name ?? 'Tema', dark, vars };
}

/** The editor's variables as a VS Code theme. */
export function exportVsCodeTheme(vars: ThemeVars, name: string, dark: boolean): string {
  const colors: Record<string, string> = {};
  for (const [k, v] of UI_MAP) if (vars[v]) colors[k] = toHex(vars[v]);
  const tokenColors = SCOPES.filter(([v]) => vars[v]).map(([v, scopes]) => ({ scope: scopes, settings: { foreground: toHex(vars[v]), ...(v === '--ce-comment' ? { fontStyle: 'italic' } : {}) } }));
  return JSON.stringify({ name, type: dark ? 'dark' : 'light', colors, tokenColors }, null, 2);
}

/** c is any CSS colour */
function toHex(c: string): string {
  const m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+%?))?/.exec(c);
  if (!m) return c;
  const h = (n: number) => n.toString(16).padStart(2, '0');
  const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4];
  return '#' + h(+m[1]) + h(+m[2]) + h(+m[3]) + (a < 1 ? h(Math.round(a * 255)) : '');
}
/** c is "#rrggbb" or "rgb()" */
function luminance(c: string): number {
  const hex = /^#([0-9a-f]{6})/i.exec(c)?.[1];
  const rgb = hex ? [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) : (/(\d+)\D+(\d+)\D+(\d+)/.exec(c)?.slice(1).map(Number) ?? [255, 255, 255]);
  return (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
}

/** Applies variables to an editor (null removes the theme). */
export function applyTheme(ed: Editor, vars: ThemeVars | null) {
  const s = ed.host.style;
  for (const k of Object.keys(ed.themeVars ?? {})) s.removeProperty(k);
  ed.themeVars = vars ?? {};
  for (const [k, v] of Object.entries(ed.themeVars)) s.setProperty(k, v);
  ed.themeChange?.();
  ed.emit('theme', ed.themeVars);
}

/** The value a variable has now (theme, page or default). */
function current(ed: Editor, v: string): string {
  const own = ed.themeVars?.[v];
  if (own) return own;
  const probe = document.createElement('span');
  probe.style.color = `var(${v}, transparent)`;
  ed.els.measure.append(probe);
  const c = getComputedStyle(probe).color;
  probe.remove();
  if (c !== 'rgba(0, 0, 0, 0)') return c;
  // Not set anywhere: the default written in the editor's own CSS ("var(--ce-bg,#fff)").
  return defaultOf(v);
}
const defaults = new Map<string, string>();
function defaultOf(v: string): string {
  if (!defaults.size) {
    for (const st of document.querySelectorAll('style')) {
      for (const m of (st.textContent ?? '').matchAll(/var\((--ce-[\w-]+),\s*((?:[^()]|\([^()]*\))+)\)/g)) if (!defaults.has(m[1])) defaults.set(m[1], m[2].trim());
    }
  }
  return defaults.get(v) ?? '';
}

/** The theme editor panel. */
export function openThemeEditor(ed: Editor) {
  const p = ed.phrases;
  ed.host.querySelector('.ce-themeed')?.remove();
  const box = document.createElement('div');
  box.className = 'ce-themeed';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', p.themeEditor);
  const head = document.createElement('div');
  head.className = 'ce-themeed-head';
  setHtml(head, `<b></b><button type="button" data-a="import"></button><button type="button" data-a="export"></button><button type="button" data-a="reset"></button><button type="button" data-a="close" aria-label="✕">✕</button>`);
  (head.querySelector('b') as HTMLElement).textContent = p.themeEditor;
  const btnText: Record<string, string> = { import: p.themeImport, export: p.themeExport, reset: p.themeReset };
  head.querySelectorAll('button[data-a]').forEach((b) => { const a = (b as HTMLElement).dataset.a ?? ''; if (btnText[a]) b.textContent = btnText[a]; });
  const body = document.createElement('div');
  body.className = 'ce-themeed-body';
  const draw = () => {
    body.replaceChildren();
    for (const [group, vars] of THEME_GROUPS) {
      const h = document.createElement('h4');
      h.textContent = p['themeGroup_' + group] ?? group;
      body.append(h);
      for (const v of vars) {
        const row = document.createElement('label');
        row.className = 'ce-themeed-row';
        const value = current(ed, v);
        const sw = document.createElement('input');
        sw.type = 'color';
        sw.value = toHex(value).slice(0, 7).padEnd(7, '0');
        const text = document.createElement('input');
        text.type = 'text';
        text.value = value;
        text.spellcheck = false;
        const name = document.createElement('span');
        name.textContent = p['themeVar_' + v.slice(5)] ?? v.slice(5);
        const set = (val: string) => { applyTheme(ed, { ...(ed.themeVars ?? {}), [v]: val }); };
        sw.addEventListener('input', () => {
          // Keep the alpha of translucent colours (selections, highlights).
          const a = /rgba\([^)]*,\s*([\d.]+)\)/.exec(text.value)?.[1];
          const hex = sw.value, val = a ? `rgba(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)}, ${a})` : hex;
          text.value = val; set(val);
        });
        text.addEventListener('change', () => set(text.value.trim()));
        row.append(sw, name, text);
        body.append(row);
      }
    }
  };
  head.addEventListener('click', async (e) => {
    const a = (e.target as HTMLElement).closest('button')?.dataset.a;
    if (a === 'close') { box.remove(); ed.focus(); }
    else if (a === 'reset') { applyTheme(ed, null); draw(); }
    else if (a === 'export') {
      const dark = luminance(current(ed, '--ce-bg') || '#fff') < 0.4;
      const all: ThemeVars = {};
      for (const [, vars] of THEME_GROUPS) for (const v of vars) { const c = current(ed, v); if (c) all[v] = c; }
      const json = exportVsCodeTheme(all, 'March', dark);
      const cssText = ':root {\n' + Object.entries(all).map(([k, v]) => `  ${k}: ${v};`).join('\n') + '\n}';
      try { await navigator.clipboard.writeText(json + '\n\n/* CSS */\n' + cssText); ed.toast(p.themeCopied); } catch { ed.toast(p.themeCopyFailed, 'warn'); }
      ed.emit('themeExport', { json, css: cssText });
    } else if (a === 'import') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.onchange = async () => {
        const f = input.files?.[0];
        if (!f) return;
        try { const t = importVsCodeTheme(await f.text()); applyTheme(ed, t.vars); draw(); ed.toast(p.themeImported.replace('{name}', t.name)); }
        catch { ed.toast(p.themeImportFailed, 'warn'); }
      };
      input.click();
    }
  });
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); box.remove(); ed.focus(); } });
  box.append(head, body);
  ed.host.append(box);
  draw();
  body.querySelector<HTMLElement>('input')?.focus();
  return true;
}

export const THEME_CSS = `
.ce-themeed{position:absolute;right:12px;top:12px;bottom:34px;z-index:33;width:320px;max-width:calc(100% - 24px);display:flex;flex-direction:column;border-radius:12px;
 background:var(--ce-panel-bg,#fff);color:var(--ce-fg,#222);border:1px solid var(--ce-panel-border,rgba(0,0,0,.15));box-shadow:0 12px 32px rgba(0,0,0,.2);font:12px system-ui,sans-serif}
.ce-themeed-head{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px 10px;border-bottom:1px solid var(--ce-panel-border,rgba(0,0,0,.1))}
.ce-themeed-head b{flex:1 0 calc(100% - 40px);font-size:13px;order:-2}
.ce-themeed-head button[data-a=close]{order:-1}
.ce-themeed-head button{font:inherit;padding:3px 8px;border-radius:6px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit;cursor:pointer}
.ce-themeed-body{overflow:auto;padding:4px 10px 10px}
.ce-themeed h4{margin:10px 0 4px;font-size:11px;text-transform:uppercase;letter-spacing:.06em;opacity:.6}
.ce-themeed-row{display:grid;grid-template-columns:26px 1fr 120px;gap:8px;align-items:center;padding:2px 0}
.ce-themeed-row input[type=color]{width:24px;height:20px;padding:0;border:1px solid rgba(127,127,127,.4);border-radius:4px;background:none;cursor:pointer}
.ce-themeed-row input[type=text]{font:11px var(--ce-font,monospace);padding:2px 5px;border-radius:4px;border:1px solid rgba(127,127,127,.3);background:transparent;color:inherit;min-width:0}
.ce-ligatures .ce-text{font-variant-ligatures:contextual common-ligatures}
`;
