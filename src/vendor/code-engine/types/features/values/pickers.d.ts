import type { UiKit } from './popup.ts';
export type PickerKind = 'date' | 'time' | 'datetime';
export interface PickerContext {
    kind: PickerKind;
    value: Date;
    seconds: boolean;
    locale: string;
    phrases: Record<string, string>;
    onChange: (d: Date) => void;
    commit: () => void;
    cancel: () => void;
    ui: UiKit;
}
export type PickerFactory = (ctx: PickerContext) => HTMLElement;
/** Built-in pickers (default). */
export declare const builtInPickers: Record<PickerKind, PickerFactory>;
/** Replacement example: the browser's own inputs. */
export declare const nativePickers: Record<PickerKind, PickerFactory>;
export declare const PICKER_CSS = "\n.ce-cal{display:flex;flex-direction:column;gap:6px}\n.ce-cal-head{display:flex;align-items:center;justify-content:space-between}\n.ce-cal-title{font-weight:600;text-transform:capitalize}\n.ce-cal-nav{border:0;background:transparent;color:inherit;font-size:18px;width:28px;height:28px;border-radius:8px;cursor:pointer}\n.ce-cal-nav:hover{background:var(--ce-panel-hover,rgba(0,0,0,.06))}\n.ce-cal-grid{display:grid;grid-template-columns:repeat(7,32px);gap:2px;outline:none}\n.ce-cal-grid:focus-visible{box-shadow:0 0 0 2px var(--ce-accent,#2563eb);border-radius:8px}\n.ce-cal-wd{font-size:11px;text-align:center;color:var(--ce-gutter-fg,#888);padding:2px 0}\n.ce-cal-day{border:0;background:transparent;color:inherit;height:30px;border-radius:8px;cursor:pointer;font:13px system-ui,sans-serif;transition:background .12s}\n.ce-cal-day:hover{background:var(--ce-panel-hover,rgba(0,0,0,.06))}\n.ce-cal-day.ce-out{opacity:.4}\n.ce-cal-day.ce-today{box-shadow:inset 0 0 0 1px var(--ce-accent,#2563eb)}\n.ce-cal-day.ce-sel{background:var(--ce-accent,#2563eb);color:#fff;font-weight:600}\n.ce-clockwrap{display:flex;align-items:center;justify-content:center;gap:10px}\n.ce-clock{display:flex;align-items:center;gap:4px}\n.ce-clock-part{display:flex;flex-direction:column;align-items:center}\n.ce-clock-in{width:44px;text-align:center;font:600 20px Consolas,monospace;padding:2px 0;border-radius:8px;border:1px solid var(--ce-panel-border,rgba(0,0,0,.15));background:var(--ce-bg,#fff);color:inherit}\n.ce-clock-in:focus{outline:none;border-color:var(--ce-accent,#2563eb)}\n.ce-clock-btn{border:0;background:transparent;color:var(--ce-gutter-fg,#888);font-size:10px;cursor:pointer;padding:2px 10px;border-radius:6px}\n.ce-clock-btn:hover{color:var(--ce-accent,#2563eb);background:var(--ce-panel-hover,rgba(0,0,0,.05))}\n.ce-clock-sep{font:600 20px Consolas,monospace;padding-bottom:2px}\n.ce-dtpick{display:flex;flex-direction:column;gap:10px}\n";
