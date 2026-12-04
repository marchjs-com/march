// The Paragraph panel: alignment and justification, indents (start, end, first line), space before / after, text
// direction and hyphenation (on / off, the shortest word and the letters kept before / after the hyphen) with a live
// sample in the paragraph's language (Turkish syllable rules for "tr"). Changes the paragraphs of the selection while
// typing, else every paragraph of the active text layer; one undo step each.
import { computed, untrack } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { t } from "../../../../core/i18n.ts";
import { Segmented } from "../../../forms/segmented/index.ts";
import { Toggle } from "../../../forms/toggle/index.ts";
import { SectionLabel } from "../../../typography/section-label/index.ts";
import { applyPara, resolvePara, resolveChar, locateIndex, runAt, styleSheet } from "../../../../image/doc/text/styles.ts";
import { hyphenate, plainText, type ParaStyle } from "../../../../image/doc/index.ts";
import type { IconDef } from "../../../../icons/svg.ts";
import type { Editor } from "../editor.ts";
import { CICONS, numField, activeText, textRange, editActiveText } from "./creative-common.ts";

type Align = ParaStyle["align"];
const ALIGNS: { value: Align; label: string; icon: unknown }[] = [
  { value: "left", label: "Align start", icon: CICONS.alignLeft },
  { value: "center", label: "Center", icon: CICONS.alignCenter },
  { value: "right", label: "Align end", icon: CICONS.alignRight },
  { value: "justify-left", label: "Justify, last line start", icon: CICONS.justifyLeft },
  { value: "justify-center", label: "Justify, last line centered", icon: CICONS.justifyCenter },
  { value: "justify-right", label: "Justify, last line end", icon: CICONS.justifyRight },
  { value: "justify-all", label: "Justify all lines", icon: CICONS.justifyAll },
];

/** The paragraph style at the start of the range the panel edits, and its language (null: no text layer). */
export function currentPara(ed: Editor): { para: ParaStyle; lang: string | undefined; sample: string } | null {
  const l = activeText(ed), d = ed.doc;
  if (!l || !d) return null;
  const tx = l.text, r = textRange(ed, l), at = Math.min(r.b, r.a + 1), p = tx.paragraphs[locateIndex(tx, r.a).para] ?? tx.paragraphs[0]!;
  const sheet = styleSheet(d);
  const words = plainText(tx).split(/[^\p{L}]+/u).sort((x, y) => y.length - x.length);
  return { para: resolvePara(tx, p, sheet), lang: resolveChar(tx, p, runAt(tx, at), sheet).lang, sample: words[0] ?? "" };
}

/** Apply paragraph settings to the active text layer (one undo step); false when there is none. */
export function applyParagraph(ed: Editor, label: string, patch: Partial<ParaStyle>): boolean {
  return editActiveText(ed, label, (tx, r) => {
    applyPara(tx, r.a, r.b, patch);
    if (r.all) tx.para = { ...tx.para, ...patch };
  });
}

export default function ParagraphPanel(ed: Editor): Element {
  const cur = computed(() => {
    const e = ed.active();
    e?.rev(); e?.srev(); ed.tool();
    return currentPara(ed);
  });
  const para = (): ParaStyle | null => cur()?.para ?? null;
  const set = (label: string, patch: Partial<ParaStyle>, said: string): void => {
    if (applyParagraph(ed, label, patch)) { ed.announce(said); return; }
    if (patch.align && ["left", "center", "right"].includes(patch.align)) { ed.setOption("align", patch.align, "type"); ed.announce(t`${said} for new text`); return; }
    ed.announce(t`Select a text layer first`);
  };
  const field = (label: string, icon: IconDef, key: "indentLeft" | "indentRight" | "indentFirst" | "spaceBefore" | "spaceAfter", min: number): Element =>
    numField({ label, icon, suffix: "pt", min, max: 5000, value: () => para()?.[key] ?? 0, set: (v) => set(key.startsWith("indent") ? "Paragraph Indent" : "Paragraph Spacing", { [key]: v }, `${label} ${v} pt`) });
  const limit = (label: string, i: 0 | 1 | 2): Element =>
    numField({ label, min: 1, max: 20, value: () => (para()?.hyphenMin ?? [5, 2, 2])[i], set: (v) => {
      const m = [...(untrack(para)?.hyphenMin ?? [5, 2, 2])] as [number, number, number];
      m[i] = Math.round(v);
      set("Hyphenation", { hyphenMin: m }, `${label} ${Math.round(v)}`);
    } });

  return h("div", { class: "m-pe-creative m-pe-paragraph", role: "region", "aria-label": t`Paragraph` },
    () => (cur() ? null : h("p", { class: "m-pe-c-note" }, t`No text layer selected: alignment applies to the next text you type`)),
    h(Segmented<Align>, {
      size: "sm", class: "m-pe-pa-align", "aria-label": t`Alignment`,
      options: ALIGNS.map((a) => ({ value: a.value, icon: a.icon, title: t(a.label), label: "" })),
      get value() { return para()?.align ?? ((ed.toolOptions(), ed.options("type").align as Align | undefined) ?? "left"); },
      setValue: (v: Align | null) => { if (v) set("Paragraph Alignment", { align: v }, t(ALIGNS.find((a) => a.value === v)!.label)); },
    }),
    h(SectionLabel, { as: "span", size: "sm", class: "m-pe-c-label" }, t`Indents`),
    h("div", { class: "m-pe-c-fields" },
      field(t`Indent start`, CICONS.indentStart, "indentLeft", 0),
      field(t`Indent end`, CICONS.indentEnd, "indentRight", 0),
      field(t`Indent first line`, CICONS.indentFirst, "indentFirst", -5000)),
    h(SectionLabel, { as: "span", size: "sm", class: "m-pe-c-label" }, t`Spacing`),
    h("div", { class: "m-pe-c-fields" },
      field(t`Space before`, CICONS.spaceBefore, "spaceBefore", 0),
      field(t`Space after`, CICONS.spaceAfter, "spaceAfter", 0)),
    h(Segmented<"ltr" | "rtl">, {
      size: "sm", class: "m-pe-pa-dir", "aria-label": t`Text direction`,
      options: [{ value: "ltr", label: t`Left to right` }, { value: "rtl", label: t`Right to left` }],
      get value() { return para()?.direction ?? "ltr"; },
      setValue: (v: "ltr" | "rtl" | null) => { if (v) set("Text Direction", { direction: v }, v === "rtl" ? t`Right to left` : t`Left to right`); },
    }),
    h(SectionLabel, { as: "span", size: "sm", class: "m-pe-c-label" }, t`Hyphenation`),
    h(Toggle, {
      class: "m-pe-c-flag", label: t`Hyphenate`,
      get value() { return para()?.hyphenate ?? true; },
      setValue: (v: boolean | null) => set("Hyphenation", { hyphenate: !!v }, v ? t`Hyphenation on` : t`Hyphenation off`),
    }),
    h("div", { class: "m-pe-c-fields m-pe-pa-limits" },
      limit(t`Shortest word`, 0),
      limit(t`Letters before the hyphen`, 1),
      limit(t`Letters after the hyphen`, 2)),
    () => {
      const c = cur();
      if (!c || !c.para.hyphenate || !c.sample) return null;
      const lang = c.lang ?? "en", min = c.para.hyphenMin ?? [5, 2, 2];
      return h("p", { class: "m-pe-pa-sample", "aria-live": "polite" },
        h("span", { class: "m-pe-c-num-label" }, lang.startsWith("tr") ? t`Turkish syllables` : t`Sample`),
        h("span", { class: "m-pe-pa-word", lang }, hyphenate(c.sample, lang, min, "·")));
    });
}
