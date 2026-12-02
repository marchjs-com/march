import type { Editor } from '../editor.ts';
/** "--ce-bg" → "#1e1e1e" */
export type ThemeVars = Record<string, string>;
/** A token colour rule of a VS Code theme. */
export type VsCodeTokenRule = {
    scope?: string | string[];
    settings?: {
        foreground?: string;
        fontStyle?: string;
    };
};
/** A VS Code colour theme (the parts used here). */
export type VsCodeTheme = {
    name?: string;
    type?: string;
    colors?: Record<string, string>;
    tokenColors?: VsCodeTokenRule[];
};
/** Theme variables shown in the editor, by group. */
export declare const THEME_GROUPS: [string, string[]][];
/**
  * A VS Code theme (JSON text or object, comments allowed) as editor variables.
 */
export declare function importVsCodeTheme(theme: string | VsCodeTheme): {
    name: string;
    dark: boolean;
    vars: ThemeVars;
};
/** The editor's variables as a VS Code theme. */
export declare function exportVsCodeTheme(vars: ThemeVars, name: string, dark: boolean): string;
/** Applies variables to an editor (null removes the theme). */
export declare function applyTheme(ed: Editor, vars: ThemeVars | null): void;
/** The theme editor panel. */
export declare function openThemeEditor(ed: Editor): boolean;
export declare const THEME_CSS = "\n.ce-themeed{position:absolute;right:12px;top:12px;bottom:34px;z-index:33;width:320px;max-width:calc(100% - 24px);display:flex;flex-direction:column;border-radius:12px;\n background:var(--ce-panel-bg,#fff);color:var(--ce-fg,#222);border:1px solid var(--ce-panel-border,rgba(0,0,0,.15));box-shadow:0 12px 32px rgba(0,0,0,.2);font:12px system-ui,sans-serif}\n.ce-themeed-head{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px 10px;border-bottom:1px solid var(--ce-panel-border,rgba(0,0,0,.1))}\n.ce-themeed-head b{flex:1 0 calc(100% - 40px);font-size:13px;order:-2}\n.ce-themeed-head button[data-a=close]{order:-1}\n.ce-themeed-head button{font:inherit;padding:3px 8px;border-radius:6px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit;cursor:pointer}\n.ce-themeed-body{overflow:auto;padding:4px 10px 10px}\n.ce-themeed h4{margin:10px 0 4px;font-size:11px;text-transform:uppercase;letter-spacing:.06em;opacity:.6}\n.ce-themeed-row{display:grid;grid-template-columns:26px 1fr 120px;gap:8px;align-items:center;padding:2px 0}\n.ce-themeed-row input[type=color]{width:24px;height:20px;padding:0;border:1px solid rgba(127,127,127,.4);border-radius:4px;background:none;cursor:pointer}\n.ce-themeed-row input[type=text]{font:11px var(--ce-font,monospace);padding:2px 5px;border-radius:4px;border:1px solid rgba(127,127,127,.3);background:transparent;color:inherit;min-width:0}\n.ce-ligatures .ce-text{font-variant-ligatures:contextual common-ligatures}\n";
