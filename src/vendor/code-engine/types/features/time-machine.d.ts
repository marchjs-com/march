import type { Editor } from '../editor.ts';
import type { Change } from '../state/changes.ts';
export type Moment = {
    time: number;
    changes: Change[];
};
export type Snapshot = {
    name: string;
    time: number;
    text: string;
};
/** Applies ascending changes (positions in the text before them) to a string. */
export declare function applyToString(text: string, changes: Change[]): string;
export declare class TimeMachine {
    ed: Editor;
    base: string;
    baseTime: number;
    moments: Moment[];
    /** text after moment k-1, for k a multiple of CHECK_EVERY */
    checkpoints: Map<number, string>;
    bar: HTMLElement | null;
    /** the read-only view of the past */
    view: Editor | null;
    viewBox: HTMLElement | undefined;
    range: HTMLInputElement | undefined;
    when: HTMLElement | undefined;
    playBtn: HTMLElement | undefined;
    snap: Snapshot | null;
    memSnaps: Snapshot[] | undefined;
    at: number;
    playing: number;
    off: () => void;
    constructor(ed: Editor);
    dispose(): void;
    reset(): void;
    /** Drops the oldest half (the base moves forward). */
    trim(): void;
    /** The text after the first k moments. */
    textAt(k: number): string;
    /** Time of the state after k moments. */
    timeAt(k: number): number;
    storageKey(): string;
    snapshots(): Snapshot[];
    saveSnapshots(list: Snapshot[]): void;
    /** Keeps a named copy of the text. */
    snapshot(name?: string): boolean;
    /** Opens the slider over the editor. `snap` shows a snapshot instead of a moment. */
    open(snap?: Snapshot): boolean;
    syncSlider(toEnd: boolean): void;
    show(k: number): void;
    showText(text: string, label: string): void;
    /** Replays the typing from the slider to now. */
    play(): void;
    stop(): void;
    /** Puts the shown text back into the editor (one undo step). */
    restore(): void;
    pickSnapshot(): void;
    close(): void;
}
export declare const TIMEMACHINE_CSS = "\n.ce-tm{position:absolute;left:50%;top:8px;transform:translateX(-50%);z-index:32;display:flex;align-items:center;gap:8px;width:min(640px,calc(100% - 24px));box-sizing:border-box;\n padding:6px 8px;border-radius:12px;background:var(--ce-popup-bg,#fff);color:var(--ce-fg,#1f2328);border:1px solid var(--ce-panel-border,rgba(0,0,0,.12));\n box-shadow:0 10px 30px rgba(0,0,0,.2);font:12px system-ui,sans-serif}\n.ce-tm button{font:inherit;padding:4px 10px;border-radius:7px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit;cursor:pointer;white-space:nowrap}\n.ce-tm button.ce-primary{background:#2563eb;border-color:#2563eb;color:#fff}\n.ce-tm-play{width:34px}\n.ce-tm-range{flex:1;min-width:80px;accent-color:#2563eb}\n.ce-tm-when{min-width:110px;font-variant-numeric:tabular-nums;opacity:.75}\n.ce-tm-view{position:absolute!important;inset:52px 0 0 0;z-index:31}\n.ce-tm-view.ce{box-shadow:inset 0 0 0 2px #2563eb}\n";
