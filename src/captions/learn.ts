// Language-learning hooks shared by CaptionOverlay, TranscriptView and LyricsView: a dictionary lookup (the app's own
// function, cached per word), a ruby-like gloss over a word, and pronunciation (the app's own `speak`, or the system
// voice through speechSynthesis when the browser has one, with word boundaries for highlighting).
import { h } from "../dom/h.ts";
import { defineIcon } from "../icons/svg.ts";
import type { Cue } from "./model.ts";

/** What a dictionary says about a word. @tr Sözlüğün bir kelime hakkında söyledikleri. */
export interface Gloss {
  /** The translation or meaning. @tr Çeviri ya da anlam. */
  gloss: string;
  /** Part of speech ("noun", "isim"). @tr Sözcük türü. */
  pos?: string | undefined;
  /** Pronunciation in IPA. @tr IPA ile söyleniş. */
  ipa?: string | undefined;
  /** Example sentences. @tr Örnek cümleler. */
  examples?: readonly string[] | undefined;
}

/** Where a word was met. @tr Kelimenin geçtiği yer. */
export interface GlossContext {
  /** Language of the word. @tr Kelimenin dili. */
  lang: string;
  /** The cue it is in. @tr İçinde geçtiği ipucu. */
  cue: Cue | null;
  /** Language to explain it in. @tr Açıklanacağı dil. */
  target: string;
}

/** A dictionary: the app's lookup (sync or async); null when it does not know the word. @tr Sözlük: uygulamanın arama işlevi; bilmiyorsa null. */
export type Dictionary = (word: string, ctx: GlossContext) => Promise<Gloss | null> | Gloss | null | undefined;

/** Pronunciation: say a text in a language. @tr Söyleniş: bir metni bir dilde seslendir. */
export type Speak = (text: string, lang: string) => void | Promise<void>;

const caches = new WeakMap<Dictionary, Map<string, Promise<Gloss | null>>>();

/**
 * Look a word up (once per dictionary, language pair and word; a failure counts as unknown and is retried later).
 * @tr Bir kelimeyi arar (sözlük, dil çifti ve kelime başına bir kez; hata bilinmiyor sayılır, sonra yeniden denenir).
 */
export function lookupWord(dict: Dictionary, word: string, ctx: GlossContext): Promise<Gloss | null> {
  let cache = caches.get(dict);
  if (!cache) caches.set(dict, (cache = new Map()));
  const key = `${ctx.lang}>${ctx.target}:${word.toLocaleLowerCase(ctx.lang || undefined)}`;
  let p = cache.get(key);
  if (!p) {
    p = Promise.resolve().then(() => dict(word, ctx)).then((g) => (g && typeof g.gloss === "string" ? g : null));
    p.catch(() => cache!.delete(key));
    cache.set(key, p.catch(() => null));
  }
  return cache.get(key)!;
}

/**
 * A word with a small gloss over it (ruby): the gloss fills in when the lookup answers; it is hidden from readers,
 * who get it through `onGloss` (e.g. into the word button's label).
 * @tr Üstünde küçük bir anlam yazan kelime (ruby); anlam arama dönünce dolar.
 */
export function glossRuby(word: string, gloss: Promise<Gloss | null>, onGloss?: (g: Gloss | null) => void): Element {
  const rt = h("rt", { class: "m-hint-gloss", "aria-hidden": "true" }) as HTMLElement;
  const el = h("ruby", { class: "m-hint" }, word, h("rp", null, "("), rt, h("rp", null, ")"));
  void gloss.then((g) => { rt.textContent = g?.gloss ?? ""; el.classList.toggle("is-empty", !g); onGloss?.(g); });
  return el;
}

interface SynthLike { speak(u: unknown): void; cancel(): void }
const synth = (): SynthLike | null => ((globalThis as unknown as { speechSynthesis?: SynthLike }).speechSynthesis ?? null);
const Utterance = (): (new (text: string) => Record<string, unknown>) | null => (globalThis as unknown as { SpeechSynthesisUtterance?: new (text: string) => Record<string, unknown> }).SpeechSynthesisUtterance ?? null;

/** True when the system can speak (speechSynthesis). @tr Sistem seslendirebiliyorsa true. */
export const canSpeak = (): boolean => !!synth() && !!Utterance();

/** Options of `systemSpeak`. @tr `systemSpeak` seçenekleri. */
export interface SystemSpeakOptions {
  /** Called with the character index of each word as it is spoken. @tr Her kelime söylenirken karakter sırasıyla çağrılır. */
  onBoundary?: ((charIndex: number) => void) | undefined;
  /** Speech rate (default 0.95). @tr Konuşma hızı. */
  rate?: number | undefined;
}

/**
 * Say a text with the system voice (speechSynthesis), cancelling what it was saying; resolves when it ends (also on
 * an error or a cancel). Resolves at once where there is no voice.
 * @tr Metni sistem sesiyle söyler (önceki konuşmayı keser); bitince çözülür. Ses yoksa hemen çözülür.
 */
export function systemSpeak(text: string, lang: string, o: SystemSpeakOptions = {}): Promise<void> {
  const s = synth(), U = Utterance();
  if (!s || !U || !text.trim()) return Promise.resolve();
  s.cancel();
  return new Promise((done) => {
    const u = new U(text);
    if (lang) u["lang"] = lang;
    u["rate"] = o.rate ?? 0.95;
    u["onboundary"] = (e: { name?: string; charIndex: number }) => { if (!e.name || e.name === "word") o.onBoundary?.(e.charIndex); };
    u["onend"] = () => done();
    u["onerror"] = () => done();
    s.speak(u);
  });
}

/** The "say it" icon (a speaker with sound waves) for pronounce buttons. @tr "Seslendir" ikonu. */
export const speakIcon = /* @__PURE__ */ defineIcon("speak", ["M11 5 6 9H2v6h4l5 4V5z", "M15.5 8.5a5 5 0 0 1 0 7", "M19 5a10 10 0 0 1 0 14"]);

/** Stop the system voice. @tr Sistem sesini durdurur. */
export const stopSpeaking = (): void => { synth()?.cancel(); };
