// Dictation (Ctrl+Shift+D): speech becomes text at the caret through the browser's speech
// recognition (Chrome, Edge, Safari), in the editor's language. What is being heard shows in a
// small bubble at the caret until it is final; spoken punctuation becomes signs ("virgül" → ",",
// "nokta" → ".", "yeni satır" → new line). The operating system's own dictation (Windows Win+H,
// macOS) types through the normal input path and needs nothing from here.

import type { Editor } from '../editor.ts';

// The Web Speech API is not in the DOM lib: the small part used here.
interface SpeechAlternative { transcript: string }
interface SpeechResult { isFinal: boolean, 0: SpeechAlternative }
interface SpeechRecognitionEvent { resultIndex: number, results: { length: number, [i: number]: SpeechResult } }
interface Recognizer {
  lang: string, continuous: boolean, interimResults: boolean,
  onresult: ((e: SpeechRecognitionEvent) => void) | null, onerror: ((e: { error: string }) => void) | null, onend: (() => void) | null,
  start(): void, stop(): void,
}
type RecognizerCtor = new () => Recognizer;
type SpeechWindow = { SpeechRecognition?: RecognizerCtor, webkitSpeechRecognition?: RecognizerCtor };

/** Spoken signs, by language: [words, sign, the space after goes too]. */
const SIGNS: Record<string, [string, string, boolean][]> = {
  tr: [['yeni satır', '\n', true], ['noktalı virgül', ';', false], ['iki nokta', ':', false], ['soru işareti', '?', false], ['virgül', ',', false], ['nokta', '.', false], ['ünlem', '!', false],
    ['parantez aç', '(', true], ['parantez kapat', ')', false], ['tırnak aç', '"', true], ['tırnak kapat', '"', false]],
  en: [['new line', '\n', true], ['question mark', '?', false], ['exclamation mark', '!', false], ['semicolon', ';', false], ['full stop', '.', false], ['comma', ',', false], ['period', '.', false],
    ['colon', ':', false], ['open paren', '(', true], ['close paren', ')', false]],
};
const compiled = new Map<string, [RegExp, string][]>();

/** Spoken punctuation to signs (word edges by Unicode letters: "ünlem" works). */
export function spokenToText(text: string, locale: string): string {
  const lang = locale.startsWith('tr') ? 'tr' : 'en';
  let rules = compiled.get(lang);
  if (!rules) {
    // Longer phrases first ("noktalı virgül" before "nokta"); closing signs take the space before them, opening ones the space after.
    rules = [...SIGNS[lang]].sort((x, y) => y[0].length - x[0].length).map(([w, sign, eatAfter]) => [new RegExp((eatAfter ? '' : '\\s*') + '(?<!\\p{L})' + w.replace(/ /g, '\\s+') + '(?!\\p{L})' + (eatAfter ? '\\s*' : ''), 'giu'), sign]);
    compiled.set(lang, rules);
  }
  let t = text;
  for (const [re, sign] of rules) t = t.replace(re, sign);
  return t.replace(/ +\n/g, '\n').replace(/\n +/g, '\n');
}

export class Dictation {
  ed: Editor;
  rec: Recognizer | null = null;
  bubble: HTMLElement | null = null;
  constructor(ed: Editor) {
    this.ed = ed;
  }
  get supported() { return typeof window !== 'undefined' && !!((window as SpeechWindow).SpeechRecognition || (window as SpeechWindow).webkitSpeechRecognition); }
  get listening() { return !!this.rec; }
  toggle() { return this.listening ? (this.stop(), true) : this.start(); }
  start() {
    const ed = this.ed, p = ed.phrases;
    if (!ed.options.dictation) return false;
    if (!this.supported) { ed.toast(p.dictUnsupported, 'warn'); return false; }
    if (ed.options.readOnly) { ed.announce(p.readOnly); return false; }
    const W = window as SpeechWindow, Rec = (W.SpeechRecognition || W.webkitSpeechRecognition) as RecognizerCtor;
    const rec = new Rec();
    rec.lang = ed.options.locale.startsWith('tr') ? 'tr-TR' : ed.options.locale;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) this.insert(r[0].transcript);
        else interim += r[0].transcript;
      }
      this.showBubble(interim);
    };
    rec.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') ed.toast(p.dictDenied, 'warn'); };
    rec.onend = () => { if (this.rec === rec) this.stop(); };
    try { rec.start(); } catch { ed.toast(p.dictUnsupported, 'warn'); return false; }
    this.rec = rec;
    ed.host.classList.add('ce-dictating');
    ed.toast(p.dictOn);
    ed.emit('dictation', true);
    this.showBubble('');
    return true;
  }
  stop() {
    const rec = this.rec;
    this.rec = null;
    try { rec?.stop(); } catch { /* already stopped */ }
    this.bubble?.remove();
    this.bubble = null;
    this.ed.host.classList.remove('ce-dictating');
    this.ed.emit('dictation', false);
  }
  /** Final words at the caret: a space before them when needed, signs for spoken punctuation. */
  insert(words: string) {
    const ed = this.ed;
    let t = spokenToText(words.trim(), ed.options.locale);
    if (!t) return;
    const head = ed.mainRange.head, before = ed.doc.slice(Math.max(0, head - 1), head);
    if (before && !/[\s([{"'\n]/.test(before) && !/^[.,;:!?)\]\n]/.test(t)) t = ' ' + t;
    // A sentence start gets a capital letter.
    const prev = ed.doc.slice(Math.max(0, head - 3), head);
    if (!prev.trim() || /[.!?]\s*$/.test(prev)) t = t.replace(/^(\s*)(\p{Ll})/u, (_m: string, s: string, c: string) => s + c.toLocaleUpperCase(ed.options.locale));
    ed.dispatch({ changes: [{ from: head, to: head, insert: t }], selection: { ranges: [{ anchor: head + t.length, head: head + t.length }] }, kind: 'input' });
  }
  showBubble(text: string) {
    const ed = this.ed;
    if (!this.bubble) { this.bubble = document.createElement('div'); this.bubble.className = 'ce-dict'; this.bubble.setAttribute('aria-live', 'polite'); ed.host.append(this.bubble); }
    this.bubble.textContent = '🎤 ' + (text || ed.phrases.dictListening);
    const c = ed.layout.coordsAt(ed.mainRange.head), o = ed.els.layer.getBoundingClientRect(), hr = ed.host.getBoundingClientRect();
    this.bubble.style.left = Math.max(4, o.left - hr.left + c.x) + 'px';
    this.bubble.style.top = o.top - hr.top + c.y + c.h + 4 + 'px';
  }
}

export const DICTATION_CSS = `
.ce-dict{position:absolute;z-index:30;max-width:60%;padding:4px 10px;border-radius:14px;background:#e5484d;color:#fff;font:12.5px system-ui,sans-serif;box-shadow:0 4px 14px rgba(229,72,77,.35);
 pointer-events:none;animation:ce-dict-pulse 1.4s ease-in-out infinite}
@keyframes ce-dict-pulse{50%{box-shadow:0 4px 22px rgba(229,72,77,.6)}}
.ce-anim-none .ce-dict{animation:none}
`;
