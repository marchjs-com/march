// Edit › Preferences (side list of sections), Keyboard Shortcuts (searchable; click a row, press a combo; conflicts
// flagged) and Color Settings. Changes apply live; Cancel puts the preferences back as they were.
import { signal, untrack, type Signal } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { t } from "../../../../core/i18n.ts";
import { formatKey } from "../../../../ui/key-label.ts";
import { roving } from "../../../../ui/focus.ts";
import { TabList } from "../../../navigation/tabs/index.ts";
import { SearchBox } from "../../../forms/search-box/index.ts";
import { Button } from "../../../actions/button/index.ts";
import { Swatch } from "../../../forms/swatch/index.ts";
import { Kbd } from "../../../typography/kbd/index.ts";
import { PROFILES, INTENTS } from "../../../../image/doc/color/profiles.ts";
import { DEFAULT_PREFS, type Editor, type Prefs, type EditorCommand } from "../editor.ts";
import type { DialogRequest, DialogContext } from "./index.ts";
import { dialog, row, num, pick, check, seg, color, section, unitOptions, fromHex, hex, type Opt } from "./kit.ts";
import type { RGBA } from "../../../../image/doc/index.ts";
import { isActivateKey } from "../../../../ui/behave.ts";

/** Preferences the dialogs add beside the editor's own (kept in ed.prefs too). */
export interface MorePrefs {
  scratch: "memory" | "opfs"; gamutColor: string; checkerColors: "light" | "medium" | "dark";
  guideColor: string; gridColor: string; sliceColor: string; gridEvery: number; gridSubdivisions: number;
  typeUnits: "pt" | "px" | "mm"; fontPreview: "off" | "small" | "medium" | "large"; smartQuotes: boolean;
  rgbSpace: string; graySpace: string; cmykSpace: string; intent: string; blackPoint: boolean;
  typeUnitsRulers: "px" | "in" | "cm" | "mm" | "pt" | "pc" | "%"; brushCursor: boolean; startScreen: boolean; exportClipboard: boolean;
}
export const MORE_DEFAULTS: MorePrefs = {
  scratch: "memory", gamutColor: "#7f7f7f", checkerColors: "light", guideColor: "#00c8ff", gridColor: "#7f8cff", sliceColor: "#3f9fff",
  gridEvery: 64, gridSubdivisions: 4, typeUnits: "pt", fontPreview: "medium", smartQuotes: true,
  rgbSpace: "sRGB IEC61966-2.1", graySpace: "Gray Gamma 2.2", cmykSpace: "Coated FOGRA39", intent: "relative", blackPoint: true,
  typeUnitsRulers: "px", brushCursor: true, startScreen: true, exportClipboard: false,
};
type All = Prefs & MorePrefs;

/** A signal-shaped handle on one preference: reading tracks ed.prefs, writing calls ed.setPrefs. */
export function prefSignal<K extends keyof All>(ed: Editor, key: K): Signal<All[K]> {
  const get = (): All[K] => ((ed.prefs() as Partial<All>)[key] ?? (MORE_DEFAULTS as Partial<All>)[key]) as All[K];
  const s = get as Signal<All[K]>;
  (s as unknown as { set: (v: All[K]) => void }).set = (v) => ed.setPrefs({ [key]: v } as Partial<Prefs>);
  (s as unknown as { peek: () => All[K] }).peek = () => untrack(get);
  return s;
}

/** The key combo of a keyboard event, in the editor's notation ("shift+mod+n"). */
export function comboOf(e: KeyboardEvent): string | null {
  const k0 = e.key.toLowerCase();
  if (["control", "shift", "alt", "meta", "os", "capslock"].includes(k0)) return null;
  const parts: string[] = [];
  if (e.altKey) parts.push("alt");
  if (e.shiftKey) parts.push("shift");
  if (e.ctrlKey || e.metaKey) parts.push("mod");
  parts.push(k0 === " " ? "space" : k0 === "+" ? "=" : k0);
  return parts.join("+");
}

/** Every command with a key: combo → commands (more than one = a conflict). */
export function keyMap(ed: Editor): Map<string, EditorCommand[]> {
  const m = new Map<string, EditorCommand[]>();
  for (const c of ed.commands.values()) { const k = ed.keyOf(c.id); if (k) m.set(k, [...(m.get(k) ?? []), c]); }
  return m;
}

const SECTIONS = ["general", "interface", "performance", "cursors", "transparency", "units", "guides", "plugins", "type", "shortcuts", "color"] as const;
type Section = (typeof SECTIONS)[number];
const sectionLabel = (s: Section): string => ({
  general: t`General`, interface: t`Interface`, performance: t`Performance`, cursors: t`Cursors`, transparency: t`Transparency & Gamut`,
  units: t`Units & Rulers`, guides: t`Guides, Grid & Slices`, plugins: t`Plugins`, type: t`Type`, shortcuts: t`Keyboard Shortcuts`, color: t`Color Settings`,
}[s]);

const UI_COLORS: { value: Prefs["uiColor"]; swatch: string }[] = [{ value: "darker", swatch: "#1b1b1d" }, { value: "dark", swatch: "#2a2a2e" }, { value: "medium", swatch: "#535358" }, { value: "light", swatch: "#e9e9ec" }];

const uiName = (v: Prefs["uiColor"]): string => ({ darker: t`Darkest`, dark: t`Dark`, medium: t`Medium gray`, light: t`Light` }[v]);

export default function preferences(ed: Editor, req: DialogRequest, _ctx: DialogContext): Promise<unknown> {
  const start = structuredClone(untrack(ed.prefs));
  const sec = signal<Section>(req.what === "shortcuts" ? "shortcuts" : req.what === "colorSettings" ? "color" : ((req.data as Section | undefined) ?? "general"));
  const P = <K extends keyof All>(k: K): Signal<All[K]> => prefSignal(ed, k);
  const colorPref = (k: "gamutColor" | "guideColor" | "gridColor" | "sliceColor", label: string): unknown => {
    const s = P(k), c = signal<RGBA>(fromHex(untrack(s)));
    const proxy = (() => c()) as Signal<RGBA>;
    Object.assign(proxy, { set: (v: RGBA) => { c.set(v); s.set(hex(v)); }, peek: () => untrack(c) });
    return row(label, () => color(proxy, label));
  };

  const pages: Record<Section, () => unknown> = {
    general: () => section(sectionLabel("general"),
      row(t`Autosave every`, () => num(P("autosave"), { min: 0, max: 60, suffix: t`min` })),
      row(t`Start screen`, () => check(P("startScreen"), t`Show the start screen without documents`)),
      row(t`Zoom with scroll wheel`, () => check(P("wheelZooms"), t`Zoom with scroll wheel`)),
      row(t`Animated zoom`, () => check(P("animatedZoom"), t`Animated zoom`)),
      row(t`Export clipboard`, () => check(P("exportClipboard"), t`Export clipboard`)),
      h(Button, { size: "sm", variant: "secondary", onClick: () => { ed.setPrefs({ ...DEFAULT_PREFS, keys: untrack(ed.prefs).keys }); ed.announce(t`Preferences reset`); } }, t`Reset Preferences`)),
    interface: () => section(sectionLabel("interface"),
      row(t`Color theme`, () => h("div", {
        class: "m-pe-pref-swatches", role: "radiogroup", "aria-label": t`Color theme`,
        onKeyDown: (e: KeyboardEvent) => { const el = roving(e, [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>("[role=radio]")], { horizontal: true }); if (el) el.click(); },
      }, UI_COLORS.map((c) => h(Swatch, {
        color: c.swatch, size: "md", shape: "square", role: "radio", label: uiName(c.value), "data-ui": c.value, mark: true,
        selected: () => ed.prefs().uiColor === c.value, tabindex: () => (ed.prefs().uiColor === c.value ? "0" : "-1"),
        onClick: () => { ed.setPrefs({ uiColor: c.value }); ed.announce(t`Interface: ${uiName(c.value)}`); },
      })))),
      row(t`High contrast`, () => check(P("highContrast"), t`High contrast`)),
      row(t`Animations`, () => check(P("motion"), t`Interface animations`)),
      row(t`Language`, () => pick(P("lang"), [{ value: "", label: t`Page language` }, { value: "en", label: "English" }, { value: "tr", label: "Türkçe" }])),
      row(t`Marching ants speed`, () => num(P("antsSpeed"), { min: 0, max: 60 }))),
    performance: () => section(sectionLabel("performance"),
      row(t`Tile cache`, () => num(P("cacheMB"), { min: 64, max: 16384, step: 64, suffix: "MB" })),
      row(t`Workers`, () => check(P("workers"), t`Render with workers`)),
      row(t`History states`, () => num(P("historyStates"), { min: 1, max: 1000 })),
      row(t`History memory`, () => num(P("historyMB"), { min: 64, max: 65536, step: 64, suffix: "MB" })),
      row(t`Scratch storage`, () => pick(P("scratch"), [{ value: "memory", label: t`Memory` }, { value: "opfs", label: t`Browser storage (OPFS)` }]))),
    cursors: () => section(sectionLabel("cursors"),
      row(t`Painting cursors`, () => pick(P("cursors"), [{ value: "standard", label: t`Standard` }, { value: "precise", label: t`Precise` }, { value: "tip", label: t`Brush tip` }, { value: "tip-crosshair", label: t`Brush tip with crosshair` }])),
      row(t`Brush preview`, () => check(P("brushCursor"), t`Show the brush outline`))),
    transparency: () => section(sectionLabel("transparency"),
      row(t`Grid size`, () => seg(P("checker"), [{ value: "none", label: t`None` }, { value: "small", label: t`Small` }, { value: "medium", label: t`Medium` }, { value: "large", label: t`Large` }], t`Grid size`)),
      row(t`Grid colors`, () => pick(P("checkerColors"), [{ value: "light", label: t`Light` }, { value: "medium", label: t`Medium` }, { value: "dark", label: t`Dark` }])),
      colorPref("gamutColor", t`Gamut warning color`)),
    units: () => section(sectionLabel("units"),
      row(t`Rulers`, () => pick(P("units"), unitOptions(true) as Opt<Prefs["units"]>[])),
      row(t`Pixel grid from`, () => num(P("pixelGridAt"), { min: 1, max: 64, suffix: "×" }))),
    guides: () => section(sectionLabel("guides"),
      colorPref("guideColor", t`Guide color`), colorPref("gridColor", t`Grid color`), colorPref("sliceColor", t`Slice color`),
      row(t`Gridline every`, () => num(P("gridEvery"), { min: 1, max: 2000, suffix: "px" })),
      row(t`Subdivisions`, () => num(P("gridSubdivisions"), { min: 1, max: 100 }))),
    plugins: () => section(sectionLabel("plugins"), () => {
      const list = [...((ed as unknown as { plugins: Map<string, unknown> }).plugins?.keys() ?? [])];
      return list.length ? h("ul", { class: "m-pe-pref-plugins" }, list.map((id) => h("li", {}, id))) : h("p", { class: "m-pe-dlg-note" }, t`No plugins are installed.`);
    }),
    type: () => section(sectionLabel("type"),
      row(t`Type units`, () => pick(P("typeUnits"), [{ value: "pt", label: t`Points` }, { value: "px", label: t`Pixels` }, { value: "mm", label: t`Millimeters` }])),
      row(t`Font preview size`, () => pick(P("fontPreview"), [{ value: "off", label: t`Off` }, { value: "small", label: t`Small` }, { value: "medium", label: t`Medium` }, { value: "large", label: t`Large` }])),
      row(t`Smart quotes`, () => check(P("smartQuotes"), t`Use smart quotes`))),
    shortcuts: () => shortcutsPage(ed),
    color: () => section(sectionLabel("color"),
      row(t`RGB working space`, () => pick(P("rgbSpace"), PROFILES.filter((p) => p.kind !== "gray").map((p) => ({ value: p.name, label: p.name })))),
      row(t`Gray working space`, () => pick(P("graySpace"), PROFILES.filter((p) => p.kind === "gray").map((p) => ({ value: p.name, label: p.name })))),
      row(t`CMYK working space`, () => pick(P("cmykSpace"), ["Coated FOGRA39", "U.S. Web Coated (SWOP) v2", "Japan Color 2001 Coated", "Uncoated FOGRA29"].map((n) => ({ value: n, label: n })))),
      row(t`Conversion intent`, () => pick(P("intent"), INTENTS.map((i) => ({ value: i.value, label: t(i.label) })))),
      row(t`Black point compensation`, () => check(P("blackPoint"), t`Use black point compensation`))),
  };

  return dialog(ed, {
    title: req.what === "shortcuts" ? t`Keyboard Shortcuts` : req.what === "colorSettings" ? t`Color Settings` : t`Preferences`, size: "lg", class: "m-pe-prefs",
    onCancel: () => { ed.setPrefs(start); ed.announce(t`Preferences restored`); },
    onOk: () => true,
    body: () => h("div", { class: "m-pe-pref" },
      h(TabList, { class: "m-pe-pref-nav", orientation: "vertical", label: t`Preference sections`, tabs: SECTIONS.map((s) => ({ id: s, label: sectionLabel(s) })), value: () => sec(), onSelect: (id: string) => sec.set(id as Section) }),
      h("div", { class: "m-pe-pref-page", role: "tabpanel", "aria-label": () => sectionLabel(sec()) }, () => { const s = sec(); return untrack(pages[s]); })),
  });
}

/** Keyboard Shortcuts: every command with its key; click (or Enter) a row, then press the new combo. */
function shortcutsPage(ed: Editor): unknown {
  const q = signal(""), editing = signal<string | null>(null), note = signal("");
  const rows = (): EditorCommand[] => {
    ed.commandsRev(); ed.prefs();
    const s = q().trim().toLowerCase();
    return [...ed.commands.values()].filter((c) => !s || `${t(c.label)} ${c.label} ${c.menu ?? ""} ${c.id} ${ed.keyOf(c.id) ?? ""}`.toLowerCase().includes(s))
      .sort((a, b) => (a.menu ?? "~").localeCompare(b.menu ?? "~") || a.label.localeCompare(b.label));
  };
  const conflicts = (): Map<string, EditorCommand[]> => { ed.prefs(); ed.commandsRev(); return keyMap(ed); };
  const assign = (c: EditorCommand, e: KeyboardEvent): void => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); editing.set(null); note.set(""); return; }
    if (e.key === "Tab") { editing.set(null); return; }
    if (e.key === "Backspace" || e.key === "Delete") { e.preventDefault(); ed.remap(c.id, ""); editing.set(null); note.set(t`${t(c.label)}: no shortcut`); ed.announce(untrack(note)); return; }
    const k = comboOf(e);
    if (!k) return;
    e.preventDefault(); e.stopPropagation();
    const other = [...ed.commands.values()].find((x) => x.id !== c.id && ed.keyOf(x.id) === k);
    ed.remap(c.id, k);
    editing.set(null);
    note.set(other ? t`${formatKey(k)} is also used by ${t(other.label)}` : t`${t(c.label)}: ${formatKey(k)}`);
    ed.announce(untrack(note));
  };
  return h("div", { class: "m-pe-keys" },
    h("div", { class: "m-pe-keys-bar" },
      h(SearchBox, { size: "sm", value: q, label: t`Search commands`, placeholder: t`Search commands`, shortcut: false }),
      h(Button, { size: "sm", variant: "secondary", "data-reset-keys": "", onClick: () => { ed.setPrefs({ keys: {} }); note.set(t`Shortcuts reset to defaults`); ed.announce(untrack(note)); } }, t`Reset to Defaults`)),
    h("p", { class: "m-pe-dlg-note", "aria-live": "polite" }, () => note()),
    h("div", {
      class: "m-pe-keys-list", role: "grid", "aria-label": t`Keyboard shortcuts`, "data-no-enter": "",
      onKeyDown: (e: KeyboardEvent) => { if (!untrack(editing)) roving(e, [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>("[data-cmd]")]); },
    }, () => rows().slice(0, 400).map((c) => {
      const key = (): string | undefined => { ed.prefs(); return ed.keyOf(c.id); };
      const clash = (): EditorCommand[] => { const k = key(); return k ? (conflicts().get(k) ?? []).filter((x) => x.id !== c.id) : []; };
      return h("div", {
        class: () => `m-pe-keys-row${editing() === c.id ? " is-editing" : ""}${clash().length ? " is-conflict" : ""}`, role: "row", tabindex: "-1", "data-cmd": c.id,
        "aria-label": () => `${t(c.label)}${key() ? `, ${formatKey(key()!)}` : ""}`,
        onClick: (e: MouseEvent) => { editing.set(c.id); note.set(t`Press the new shortcut for ${t(c.label)} (Backspace removes it, Esc cancels)`); (e.currentTarget as HTMLElement).focus(); },
        onKeyDown: (e: KeyboardEvent) => {
          if (untrack(editing) === c.id) { assign(c, e); return; }
          if (isActivateKey(e)) { e.preventDefault(); editing.set(c.id); note.set(t`Press the new shortcut for ${t(c.label)} (Backspace removes it, Esc cancels)`); }
        },
      },
      h("span", { role: "gridcell", class: "m-pe-keys-name" }, t(c.label)),
      h("span", { role: "gridcell", class: "m-pe-keys-menu" }, c.menu ? c.menu.split("/").map((m) => t(m)).join(" › ") : t`Tools and keys`),
      h("span", { role: "gridcell", class: "m-pe-keys-key" }, () => (editing() === c.id ? t`Press keys…` : key() ? h(Kbd, { keys: key()! }) : "—")),
      h("span", { role: "gridcell", class: "m-pe-keys-clash" }, () => (clash().length ? t`Conflicts with ${clash().map((x) => t(x.label)).join(", ")}` : "")));
    })));
}
