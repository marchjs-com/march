// Generates src/components/entry/emoji-picker/data.ts (EmojiPicker's lazily loaded dataset) from Unicode data files.
// Run once when the emoji version changes, with the downloaded sources in a folder of their own:
//   node tools/gen-emoji-data.mjs <folder>
// The folder holds (treated as data, never run):
//   emoji-test.txt   https://unicode.org/Public/emoji/16.0/emoji-test.txt
//   en.xml, tr.xml   https://raw.githubusercontent.com/unicode-org/cldr/release-46/common/annotations/{en,tr}.xml
//   en-derived.xml, tr-derived.xml   …/common/annotationsDerived/{en,tr}.xml (flags, keycaps, families)
// Output lines: "#group" starts a category; an emoji line is
//   char \t English name \t English keywords (comma separated) \t Turkish name \t Turkish keywords \t version \t tone
// where `tone` lists the code point positions a skin tone modifier follows ("" = no skin tones).
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const src = process.argv[2];
if (!src) { console.error("usage: node tools/gen-emoji-data.mjs <folder with emoji-test.txt and CLDR annotations>"); process.exit(1); }
const read = (f) => readFileSync(join(src, f), "utf8");
const out = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "components", "entry", "emoji-picker", "data.ts");

const GROUPS = {
  "Smileys & Emotion": "smileys", "People & Body": "people", "Animals & Nature": "animals", "Food & Drink": "food",
  "Travel & Places": "travel", "Activities": "activities", "Objects": "objects", "Symbols": "symbols", "Flags": "flags",
};
const TONES = [0x1f3fb, 0x1f3fc, 0x1f3fd, 0x1f3fe, 0x1f3ff];
const FE0F = 0xfe0f;
const cps = (s) => [...s].map((c) => c.codePointAt(0));
const str = (a) => String.fromCodePoint(...a);
const bare = (s) => str(cps(s).filter((c) => c !== FE0F));

// ---- emoji-test.txt: fully-qualified emoji in CLDR order; skin tone variants kept aside
const test = read("emoji-test.txt");
const version = /^# Version: ([\d.]+)/m.exec(test)?.[1] ?? "?";
const list = [];
const variants = new Set();
let group = null;
for (const line of test.split(/\r?\n/)) {
  const g = /^# group: (.+)$/.exec(line);
  if (g) { group = GROUPS[g[1].trim()] ?? null; continue; }
  const m = /^([0-9A-F ]+?)\s*; fully-qualified\s*# (\S+) E([\d.]+) (.+)$/.exec(line);
  if (!m || !group) continue;
  const code = m[1].split(" ").map((h) => parseInt(h, 16));
  const ch = str(code);
  if (code.some((c) => TONES.includes(c))) { variants.add(ch); continue; }
  list.push({ ch, group, ver: m[3], name: m[4].trim() });
}

// ---- CLDR annotations: name (tts) and keywords, looked up without FE0F
const dec = (s) => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
function annotations(...files) {
  const names = new Map(), kws = new Map();
  for (const f of files) {
    for (const m of read(f).matchAll(/<annotation cp="([^"]+)"( type="tts")?>([^<]*)<\/annotation>/g)) {
      const cp = bare(dec(m[1])), text = dec(m[3]).trim();
      if (m[2]) { if (!names.has(cp)) names.set(cp, text); } else if (!kws.has(cp)) kws.set(cp, text.split("|").map((x) => x.trim()).filter(Boolean));
    }
  }
  return { names, kws };
}
const en = annotations("en.xml", "en-derived.xml"), tr = annotations("tr.xml", "tr-derived.xml");

// ---- skin tones: where a modifier goes (positions after which it is inserted; a following FE0F is dropped)
function toned(base, pos, tone) {
  const a = cps(base), o = [];
  for (let i = 0; i < a.length; i++) {
    if (a[i] === FE0F && pos.includes(i - 1)) continue;
    o.push(a[i]);
    if (pos.includes(i)) o.push(tone);
  }
  return str(o);
}
function tonePositions(base) {
  const a = cps(base);
  // candidates: a modifier after every non-joiner, non-FE0F code point, then every single one, then pairs
  const idx = a.map((c, i) => (c !== FE0F && c !== 0x200d ? i : -1)).filter((i) => i >= 0);
  const tries = [[idx[0]], idx];
  for (let x = 0; x < idx.length; x++) for (let y = x + 1; y < idx.length; y++) tries.push([idx[x], idx[y]]);
  for (const p of tries) if (TONES.every((t) => variants.has(toned(base, p, t)))) return p;
  return null;
}

// a keyword whose every word is already in the name adds nothing to a search (the name is searched too)
const words = (s) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const clean = (kw, name) => { const n = new Set(words(name)); return [...new Set(kw.filter((k) => k && !words(k).every((w) => n.has(w))))].join(","); };
const tab = (s) => String(s ?? "").replace(/[\t\n,]/g, " ");
let missingTr = 0, withTone = 0;
const lines = [];
let last = null;
for (const e of list) {
  if (e.group !== last) { lines.push(`#${e.group}`); last = e.group; }
  const k = bare(e.ch);
  const enName = en.names.get(k) ?? e.name, trName = tr.names.get(k) ?? "";
  if (!trName) missingTr++;
  const pos = tonePositions(e.ch);
  if (pos) withTone++;
  lines.push([e.ch, tab(enName), clean((en.kws.get(k) ?? []).map(tab), enName), tab(trName), clean((tr.kws.get(k) ?? []).map(tab), trName), e.ver.replace(/\.0$/, ""), pos ? pos.join(",") : ""].join("\t"));
}

const header = `// GENERATED by tools/gen-emoji-data.mjs — do not edit. EmojiPicker's dataset, loaded lazily (never in the picker's first bytes).
// Sources: Unicode emoji-test.txt ${version} (https://unicode.org/Public/emoji/${version}/emoji-test.txt) and Unicode CLDR
// release 46 annotations and derived annotations for en and tr (https://github.com/unicode-org/cldr).
// Copyright © 1991-2024 Unicode, Inc. Licensed under the Unicode License v3 (SPDX-License-Identifier: Unicode-3.0),
// https://www.unicode.org/license.txt — this copyright and permission notice accompanies the data.
// ${list.length} emoji, ${withTone} with skin tones. Format: see tools/gen-emoji-data.mjs.
`;
const body = `${header}\n/** The emoji version of the data. */\nexport const EMOJI_VERSION = ${JSON.stringify(version)};\n/** One line per emoji (tab separated), "#group" lines between categories. */\nexport const EMOJI_LINES = ${JSON.stringify(lines.join("\n"))};\n`;
writeFileSync(out, body);
console.log(`${list.length} emoji (${withTone} with skin tones, ${missingTr} without a Turkish name) → ${out} (${Buffer.byteLength(body)} bytes)`);
