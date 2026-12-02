import type { Editor } from '../editor.ts';
interface SpeechAlternative {
    transcript: string;
}
interface SpeechResult {
    isFinal: boolean;
    0: SpeechAlternative;
}
interface SpeechRecognitionEvent {
    resultIndex: number;
    results: {
        length: number;
        [i: number]: SpeechResult;
    };
}
interface Recognizer {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    onresult: ((e: SpeechRecognitionEvent) => void) | null;
    onerror: ((e: {
        error: string;
    }) => void) | null;
    onend: (() => void) | null;
    start(): void;
    stop(): void;
}
/** Spoken punctuation to signs (word edges by Unicode letters: "ünlem" works). */
export declare function spokenToText(text: string, locale: string): string;
export declare class Dictation {
    ed: Editor;
    rec: Recognizer | null;
    bubble: HTMLElement | null;
    constructor(ed: Editor);
    get supported(): boolean;
    get listening(): boolean;
    toggle(): boolean;
    start(): boolean;
    stop(): void;
    /** Final words at the caret: a space before them when needed, signs for spoken punctuation. */
    insert(words: string): void;
    showBubble(text: string): void;
}
export declare const DICTATION_CSS = "\n.ce-dict{position:absolute;z-index:30;max-width:60%;padding:4px 10px;border-radius:14px;background:#e5484d;color:#fff;font:12.5px system-ui,sans-serif;box-shadow:0 4px 14px rgba(229,72,77,.35);\n pointer-events:none;animation:ce-dict-pulse 1.4s ease-in-out infinite}\n@keyframes ce-dict-pulse{50%{box-shadow:0 4px 22px rgba(229,72,77,.6)}}\n.ce-anim-none .ce-dict{animation:none}\n";
export {};
