// File › New: preset categories with size cards on the left, the custom settings on the right; saved custom presets.
import { signal, untrack } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { t } from "../../../../core/i18n.ts";
import { roving } from "../../../../ui/focus.ts";
import { TabList } from "../../../navigation/tabs/index.ts";
import { IconButton } from "../../../actions/icon-button/index.ts";
import { Button } from "../../../actions/button/index.ts";
import { Segmented } from "../../../forms/segmented/index.ts";
import { PROFILES } from "../../../../image/doc/color/profiles.ts";
import type { ColorMode, BitDepth, RGBA } from "../../../../image/doc/index.ts";
import type { Editor } from "../editor.ts";
import type { DialogRequest, DialogContext } from "./index.ts";
import { ICONS } from "../icons.ts";
import { dialog, row, num, pick, pickRow, seg, check, color, text, lengthRow, stored, store, unitOptions, toPx, fromPx, round, unitDecimals, section, type Unit } from "./kit.ts";

export interface DocPreset { id: string; name: string; w: number; h: number; unit: Unit; dpi: number; bg?: Background; mode?: ColorMode; depth?: BitDepth }
type Background = "white" | "black" | "bgcolor" | "transparent" | "custom";

const P = (id: string, name: string, w: number, h: number, unit: Unit = "px", dpi = 72): DocPreset => ({ id, name, w, h, unit, dpi });
export const PRESET_GROUPS: { id: string; label: string; presets: DocPreset[] }[] = [
  { id: "photo", label: "Photo", presets: [P("p-l6", "Landscape, 6 × 4", 6, 4, "in", 300), P("p-p6", "Portrait, 4 × 6", 4, 6, "in", 300), P("p-l7", "Landscape, 7 × 5", 7, 5, "in", 300), P("p-l10", "Landscape, 10 × 8", 10, 8, "in", 300), P("p-sq", "Square, 5 × 5", 5, 5, "in", 300)] },
  { id: "print", label: "Print", presets: [P("pr-a4", "A4", 210, 297, "mm", 300), P("pr-a3", "A3", 297, 420, "mm", 300), P("pr-a5", "A5", 148, 210, "mm", 300), P("pr-letter", "Letter", 8.5, 11, "in", 300), P("pr-legal", "Legal", 8.5, 14, "in", 300), P("pr-tabloid", "Tabloid", 11, 17, "in", 300)] },
  { id: "art", label: "Art & Illustration", presets: [P("a-poster", "Poster", 18, 24, "in", 300), P("a-sq", "Square canvas", 3000, 3000), P("a-hd", "Sketch HD", 2560, 1440), P("a-tablet", "Tablet canvas", 2732, 2048)] },
  { id: "web", label: "Web", presets: [P("w-common", "Web, most common", 1366, 768), P("w-large", "Web, large", 1920, 1080), P("w-min", "Web, minimum", 1024, 768), P("w-mac", "Laptop", 1440, 900), P("w-banner", "Banner", 1200, 300)] },
  { id: "mobile", label: "Mobile", presets: [P("m-phone", "Phone", 1179, 2556), P("m-phone-s", "Phone, small", 750, 1334), P("m-android", "Android", 1080, 2400), P("m-tablet", "Tablet", 1668, 2388), P("m-watch", "Watch", 396, 484)] },
  { id: "film", label: "Film & Video", presets: [P("f-hd", "HD 1080p", 1920, 1080), P("f-720", "HD 720p", 1280, 720), P("f-4k", "UHD 4K", 3840, 2160), P("f-dci", "DCI 4K", 4096, 2160), P("f-8k", "UHD 8K", 7680, 4320)] },
  { id: "social", label: "Social", presets: [P("s-post", "Square post", 1080, 1080), P("s-portrait", "Portrait post", 1080, 1350), P("s-story", "Story", 1080, 1920), P("s-cover", "Cover", 1500, 500), P("s-thumb", "Video thumbnail", 1280, 720)] },
];
const RECENT_KEY = "march.photo-editor.new.recent", SAVED_KEY = "march.photo-editor.new.saved";

/** Pixel size of a preset. */
export const presetPx = (p: DocPreset): [number, number] => [Math.round(toPx(p.w, p.unit, p.dpi)), Math.round(toPx(p.h, p.unit, p.dpi))];

export default function newDocument(ed: Editor, _req: DialogRequest, _ctx: DialogContext): Promise<unknown> {
  const saved = signal<DocPreset[]>(stored(SAVED_KEY, []));
  const recent = signal<DocPreset[]>(stored(RECENT_KEY, []));
  const groups = (): { id: string; label: string; presets: DocPreset[] }[] => [
    { id: "recent", label: t`Recent`, presets: [...saved(), ...recent()] },
    ...PRESET_GROUPS.map((g) => ({ ...g, label: t(g.label) })),
  ];
  const cat = signal(untrack(recent).length || untrack(saved).length ? "recent" : "photo");
  const chosen = signal<string | null>(null);
  const name = signal(t`Untitled-${untrack(ed.docs).length + 1}`);
  const wpx = signal(1920), hpx = signal(1080), unit = signal<Unit>("px"), dpi = signal(72);
  const artboards = signal(false), mode = signal<ColorMode>("rgb"), depth = signal<BitDepth>(8);
  const bg = signal<Background>("white"), custom = signal<RGBA>([0.9, 0.9, 0.9, 1]);
  const profile = signal("sRGB IEC61966-2.1");

  const apply = (p: DocPreset): void => {
    const [w, hh] = presetPx(p);
    chosen.set(p.id); name.set(p.name); unit.set(p.unit); dpi.set(p.dpi); wpx.set(w); hpx.set(hh);
    if (p.bg) bg.set(p.bg);
    if (p.mode) mode.set(p.mode);
    if (p.depth) depth.set(p.depth);
    ed.announce(t`${p.name}: ${w} × ${hh} px`);
  };
  const orient = (o: "portrait" | "landscape"): void => {
    const w = untrack(wpx), hh = untrack(hpx);
    if ((o === "landscape") !== (w >= hh)) { wpx.set(hh); hpx.set(w); }
  };
  const current = (): DocPreset => ({ id: `u${Date.now().toString(36)}`, name: untrack(name), w: round(fromPx(untrack(wpx), untrack(unit), untrack(dpi)), unitDecimals(untrack(unit))), h: round(fromPx(untrack(hpx), untrack(unit), untrack(dpi)), unitDecimals(untrack(unit))), unit: untrack(unit), dpi: untrack(dpi), bg: untrack(bg), mode: untrack(mode), depth: untrack(depth) });
  const savePreset = (): void => { const next = [current(), ...untrack(saved)].slice(0, 24); saved.set(next); store(SAVED_KEY, next); cat.set("recent"); ed.announce(t`Preset saved`); };
  const removePreset = (id: string): void => { const next = untrack(saved).filter((p) => p.id !== id); saved.set(next); store(SAVED_KEY, next); };

  const card = (p: DocPreset, own: boolean): unknown => {
    const [w, hh] = presetPx(p), k = 46 / Math.max(w, hh);
    return h("div", { class: "m-pe-nd-cardwrap" },
      h(Button, {
        variant: "ghost", class: "m-pe-nd-card", pressed: () => chosen() === p.id,
        "data-preset": p.id, onClick: () => apply(p), onDblClick: () => { apply(p); (globalThis.document.querySelector(".m-pe-newdoc") as HTMLElement | null)?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); },
      },
      h("span", { class: "m-pe-nd-thumb", "aria-hidden": "true" }, h("span", { class: "m-pe-nd-page", style: { width: `${Math.max(6, w * k)}px`, height: `${Math.max(6, hh * k)}px` } })),
      h("b", {}, p.name),
      h("small", {}, `${p.w} × ${p.h} ${p.unit}${p.unit === "px" ? "" : ` · ${p.dpi} ppi`}`)),
      own ? h(IconButton, { icon: ICONS.trash, size: "sm", variant: "ghost", class: "m-pe-nd-del", label: t`Delete preset ${p.name}`, onClick: () => removePreset(p.id) }) : null);
  };

  return dialog(ed, {
    title: t`New Document`, size: "lg", class: "m-pe-newdoc", ok: t`Create`,
    onOk: () => {
      const w = Math.max(1, Math.round(untrack(wpx))), hh = Math.max(1, Math.round(untrack(hpx)));
      const b = untrack(bg);
      const background = b === "bgcolor" ? untrack(ed.bg) : b === "custom" ? untrack(custom) : b;
      const e = ed.newDoc({ name: untrack(name) || undefined, width: w, height: hh, dpi: untrack(dpi), mode: untrack(mode), depth: untrack(depth), profile: untrack(profile), background });
      if (untrack(artboards)) e.doc.change("Artboard", () => { const d = e.doc; const a = d.add(d.newArtboard(d.bounds, t`Artboard 1`)); void a; });
      const r = [current(), ...untrack(recent).filter((p) => !(p.w === current().w && p.h === current().h && p.unit === current().unit))].slice(0, 8);
      store(RECENT_KEY, r);
      ed.announce(t`New document ${w} × ${hh} px`);
      return true;
    },
    body: () => h("div", { class: "m-pe-nd" },
      h("div", { class: "m-pe-nd-presets" },
        h(TabList, { class: "m-pe-nd-cats", label: t`Preset categories`, tabs: () => groups().map((g) => ({ id: g.id, label: g.label })), value: () => cat(), onSelect: (id: string) => cat.set(id) }),
        () => {
          const g = groups().find((x) => x.id === cat());
          if (!g?.presets.length) return h("p", { class: "m-pe-dlg-msg" }, t`No recent or saved presets yet.`);
          return h("div", {
            class: "m-pe-nd-cards", role: "group", "aria-label": g.label,
            onKeyDown: (e: KeyboardEvent) => { roving(e, [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>(".m-pe-nd-card")], { horizontal: true }); },
          }, g.presets.map((p) => card(p, g.id === "recent" && untrack(saved).includes(p))));
        }),
      h("div", { class: "m-pe-nd-detail" },
        h("div", { class: "m-pe-nd-name" }, text(name, t`Document name`), h(IconButton, { icon: ICONS.newLayer, size: "sm", variant: "ghost", label: t`Save preset`, onClick: savePreset })),
        lengthRow(t`Width`, wpx, unit, () => dpi(), { min: 1 }),
        lengthRow(t`Height`, hpx, unit, () => dpi(), { min: 1 }),
        row(t`Orientation`, () => h(Segmented<"portrait" | "landscape">, {
          size: "sm", "aria-label": t`Orientation`, options: [{ value: "portrait", label: t`Portrait` }, { value: "landscape", label: t`Landscape` }],
          get value() { return wpx() >= hpx() ? "landscape" as const : "portrait" as const; }, setValue: (o: "portrait" | "landscape" | null) => { if (o) orient(o); },
        })),
        row(t`Resolution`, () => num(dpi, { min: 1, max: 9999, suffix: t`ppi` })),
        row(t`Artboards`, () => check(artboards, t`Artboards`)),
        section(t`Color`,
          row(t`Color mode`, () => pick(mode, [{ value: "rgb", label: t`RGB Color` }, { value: "gray", label: t`Grayscale` }, { value: "cmyk", label: t`CMYK Color` }, { value: "lab", label: t`Lab Color` }, { value: "bitmap", label: t`Bitmap` }])),
          row(t`Bit depth`, () => seg(depth, [{ value: 8, label: "8" }, { value: 16, label: "16" }, { value: 32, label: "32" }], t`Bit depth`)),
          row(t`Background contents`, () => pick(bg, [{ value: "white", label: t`White` }, { value: "black", label: t`Black` }, { value: "bgcolor", label: t`Background Color` }, { value: "transparent", label: t`Transparent` }, { value: "custom", label: t`Custom…` }]),
            () => (bg() === "custom" ? color(custom, t`Custom background`) : null)),
          pickRow(t`Color profile`, profile, PROFILES.map((p) => ({ value: p.name, label: p.name }))),
          pickRow(t`Pixel aspect ratio`, signal("square"), [{ value: "square", label: t`Square Pixels` }])),
        h("p", { class: "m-pe-dlg-note", "aria-live": "polite" }, () => t`${Math.round(wpx())} × ${Math.round(hpx())} px · ${unitOptions(true).find((u) => u.value === unit())?.label ?? ""}`)),
    ),
  });
}
