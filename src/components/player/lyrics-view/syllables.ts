// Karaoke timing for a lyrics line that has no word times: split it into syllables (Turkish rules) or words, then
// spread the line's time over them. Timing data only: the text on screen is never split by hand (cueNodes draws the
// parts, march/motion/text animates them).
import type { Cue, CueWord } from "../../../captions/model.ts";

const VOWEL = /[aeıioöuüâîûAEIİOÖUÜÂÎÛ]/;
const LETTER = /\p{L}/u;

/**
 * Split a text into syllables. Turkish (`"tr"`, the default) is vowel based: one vowel per syllable; between two vowels
 * no consonant cuts before the second vowel (sa-at), one consonant goes with the next vowel (a-ra-ba), of two or more
 * the last one does (kar-deş, Türk-çe). Spaces and punctuation stay with the part before them, so the parts joined
 * give the text back. Other languages: one part per word.
 * @tr Bir metni hecelere ayırır. Türkçe (`"tr"`, varsayılan) ünlü tabanlıdır: her hecede bir ünlü; iki ünlü arasında
 * ünsüz yoksa ikinciden önce (sa-at), bir ünsüz sonrakine (a-ra-ba), iki ya da daha çoğunda sonuncusu sonrakine geçer
 * (kar-deş, Türk-çe). Boşluk ve noktalama öncekinde kalır; parçalar birleşince metin geri gelir. Diğer dillerde kelime kelime.
 */
export function syllables(text: string, lang = "tr"): string[] {
  const out: string[] = [];
  const tr = lang.toLowerCase().startsWith("tr");
  for (const tok of text.match(/\s+|\S+\s*/g) ?? []) {
    if (!tok.trim()) { if (out.length) out[out.length - 1] += tok; else out.push(tok); continue; }
    const ch = Array.from(tok);
    const vs = ch.flatMap((c, i) => (VOWEL.test(c) ? [i] : []));
    if (!tr || vs.length < 2) { out.push(tok); continue; }
    let cut = 0;
    for (let k = 1; k < vs.length; k++) {
      const a = vs[k - 1]!, b = vs[k]!;
      let last = -1, n = 0;
      for (let i = a + 1; i < b; i++) if (LETTER.test(ch[i]!)) { n++; last = i; }
      const at = n === 0 ? b : last;
      out.push(ch.slice(cut, at).join(""));
      cut = at;
    }
    out.push(ch.slice(cut).join(""));
  }
  return out;
}

const letters = (s: string): number => Array.from(s).filter((c) => LETTER.test(c)).length;

/**
 * Word times for a cue without them: its text in syllables (`lang` "tr") or words, the time from `start` spread by
 * letter count, at most `perPart` seconds a part (default 0.45) so a held line fills at singing pace, not over the gap.
 * @tr Kelime zamanı olmayan bir satır için zamanlar: metin hecelere (`lang` "tr") ya da kelimelere ayrılır, süre harf
 * sayısına göre dağıtılır; parça başına en çok `perPart` saniye (varsayılan 0,45).
 */
export function spreadWords(cue: Cue, lang = "tr", perPart = 0.45): CueWord[] {
  const parts = syllables(cue.text.replace(/\n/g, " "), lang).filter((p) => p.length);
  if (!parts.length || !(cue.end > cue.start)) return [];
  const span = Math.min(cue.end - cue.start, Math.max(0.6, parts.length * perPart));
  const weights = parts.map((p) => Math.max(1, letters(p)));
  const total = weights.reduce((a, b) => a + b, 0);
  let at = cue.start;
  return parts.map((text, i) => {
    const d = (span * weights[i]!) / total;
    const w = { start: at, end: at + d, text };
    at += d;
    return w;
  });
}
