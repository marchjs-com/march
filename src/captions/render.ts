// A cue as safe DOM: spans with classes, checked colors through the style object, ruby, line breaks. No HTML strings.
import { h } from "../dom/h.ts";
import type { Cue, CueSpan, CueStyle } from "./model.ts";

/** Options of `cueNodes`. @tr `cueNodes` seçenekleri. */
export interface CueNodeOptions {
  /** Render `cue.words` as `<span class="m-cue-w" data-i>` (karaoke) instead of the styled runs. @tr Kelimeleri ayrı span olarak çiz (karaoke). */
  words?: boolean | undefined;
  /** Keep colors from the file (default true); false drops them so the theme decides. @tr Dosyadaki renkleri koru (varsayılan true). */
  colors?: boolean | undefined;
}

/** A CSS color only when it is plainly one: #hex, rgb()/rgba()/hsl(), or a word. @tr Yalnız açıkça renk olan bir CSS rengi. */
export function safeColor(c: string | undefined): string | undefined {
  const v = c?.trim() ?? "";
  return /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v) || /^(?:rgba?|hsla?)\(\s*[\d.%\s,/+-]+\)$/i.test(v) || /^[a-z]{3,20}$/i.test(v) ? v : undefined;
}

const lines = (text: string): (string | Node)[] => text.split("\n").flatMap((l, i) => (i ? [h("br"), l] : [l]));

function classes(s: CueSpan, st: CueStyle): string {
  const c = [st.bold && "m-cue-b", st.italic && "m-cue-i", st.underline && "m-cue-u", st.strike && "m-cue-s", s.voice && "m-cue-v", s.className && /^[\w-]+$/.test(s.className) && `m-cue-c-${s.className}`];
  return c.filter(Boolean).join(" ");
}

/**
 * Build a cue's DOM nodes: plain text with <br> for line breaks, or one <span> per styled run (classes m-cue-b, m-cue-i,
 * m-cue-u, m-cue-s, m-cue-c-<class>, m-cue-v + data-voice; ruby as <ruby><rt>), colors only after checking them.
 * @tr Bir ipucunun DOM düğümlerini güvenle kurar (sınıflar, denetlenmiş renkler, ruby, satır sonları).
 */
export function cueNodes(cue: Cue, opts: CueNodeOptions = {}): (string | Node)[] {
  if (opts.words && cue.words?.length) return cue.words.map((w, i) => h("span", { class: "m-cue-w", "data-i": i }, ...lines(w.text)));
  if (!cue.spans?.length) return lines(cue.text);
  return cue.spans.map((s) => {
    const st = s.style ?? {}, color = opts.colors !== false ? safeColor(st.color) : undefined, bg = opts.colors !== false ? safeColor(st.background) : undefined;
    const body = s.ruby ? [h("ruby", null, ...lines(s.text), h("rt", null, s.ruby))] : lines(s.text);
    const cls = classes(s, st);
    if (!cls && !color && !bg) return body.length === 1 ? body[0]! : h("span", null, ...body);
    return h("span", { class: cls || null, "data-voice": s.voice ?? null, style: { color, background: bg } }, ...body);
  });
}
