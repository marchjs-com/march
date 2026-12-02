import type { Editor } from '../editor.ts';
import type { Change } from '../state/changes.ts';
export declare class Motion {
    ed: Editor;
    /** deleted text waiting for the next draw */
    deleted: {
        text: string;
        x: number;
        y: number;
        h: number;
    } | null;
    combo: number;
    lastKey: number;
    comboEl: HTMLDivElement;
    audio: AudioContext | null;
    off: () => void;
    themeTimer: ReturnType<typeof setTimeout> | undefined;
    comboTimer: ReturnType<typeof setTimeout> | undefined;
    typedChars: number | undefined;
    constructor(ed: Editor);
    dispose(): void;
    get on(): boolean;
    /** Remembers a small deletion and where it was drawn. */
    beforeChange(ch: Change[]): void;
    afterChange(c: {
        kind: string;
        changes: Change[];
    }): void;
    /**
     * A glow over [from, to) on one line, drawn straight into the front layer: no redraw of the
     * editor per keystroke (going through the flash list cost a render each time).
     */
    glow(from: number, to: number, cls: string): void;
    /** Call before switching theme variables: colours cross-fade for a moment. */
    themeChange(): void;
    onTyped(text: string): void;
    particles(): void;
    showCombo(): void;
    /** A short typewriter click, made by the browser (no sound file). */
    click(soft: boolean): void;
    /** A badge once per kind (remembered in this browser). */
    badge(text: string, key: string): void;
}
export declare const MOTION_CSS = "\n.ce-deleted{position:absolute;left:0;top:0;white-space:pre;pointer-events:none;color:var(--ce-deleted,#e5484d);text-decoration:line-through;text-decoration-color:rgba(229,72,77,.6);line-height:var(--ce-line-height,20px)}\n.ce-flash-typed{position:absolute;border-radius:3px;background:var(--ce-typed-glow,rgba(37,99,235,.22));animation:ce-typed .38s ease-out forwards}\n@keyframes ce-typed{from{opacity:1}to{opacity:0}}\n.ce-flash-flow{position:absolute;border-radius:3px;background:linear-gradient(90deg,transparent,var(--ce-typed-glow,rgba(37,99,235,.28)) 40%,transparent 80%);background-size:250% 100%;animation:ce-flow .5s ease-out forwards}\n@keyframes ce-flow{from{background-position:100% 0;opacity:1}to{background-position:0 0;opacity:0}}\n.ce-anim-full .ce-ghost::after{animation:ce-ghost-in .22s ease-out}\n@keyframes ce-ghost-in{from{opacity:0;transform:translateX(-4px)}}\n.ce-anim-full .ce-diag{animation:ce-squiggle .35s ease-out}\n@keyframes ce-squiggle{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}\n.ce-theme-anim,.ce-theme-anim *{transition:color .4s ease,background-color .4s ease,border-color .4s ease,fill .4s ease!important}\n.ce-particle{position:absolute;left:0;top:0;width:4px;height:4px;margin:-2px 0 0 -2px;border-radius:50%;pointer-events:none}\n.ce-combo{position:absolute;right:18px;top:10px;z-index:7;padding:2px 10px;border-radius:999px;font:700 13px system-ui,sans-serif;color:#fff;\n background:linear-gradient(135deg,#f97316,#db2777);box-shadow:0 4px 14px rgba(219,39,119,.35);pointer-events:none}\n.ce-combo[hidden]{display:none}\n@media (prefers-reduced-motion: reduce){.ce-flash-typed,.ce-flash-flow,.ce-deleted,.ce-particle{display:none}.ce-diag{animation:none!important}}\n";
