// The Gradients panel: gradient presets in folders (Basics, Vivid, Soft and your own groups) as a grid of strips. A
// click makes it the Gradient tool's gradient (and the one Fill and gradient fills use); "Foreground to Background"
// follows the current colors. New makes one from the foreground and background colors, Edit opens March's
// GradientEditor on the selected preset (type, angle, stops, opacity), F2 / double click renames, Delete removes, and
// the type buttons set how the tool draws it (linear, radial, angle, reflected, diamond).
import { signal, computed, untrack } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { t } from "../../../../core/i18n.ts";
import { cx } from "../../../../core/util.ts";
import { IconButton } from "../../../actions/icon-button/index.ts";
import { Menu } from "../../../actions/menu/index.ts";
import { Segmented } from "../../../forms/segmented/index.ts";
import { SearchBox } from "../../../forms/search-box/index.ts";
import { Swatch } from "../../../forms/swatch/index.ts";
import { Disclosure } from "../../../layout/disclosure/index.ts";
import { ContextMenu } from "../../../overlays/context-menu/index.ts";
import { Empty } from "../../../feedback/empty/index.ts";
import { GradientEditor, parseGradient, gradientCss, type Gradient as CssGradient } from "../../../composite/gradient-editor/index.ts";
import { parse as parseColor } from "../../../composite/color-picker/color.ts";
import type { Gradient, RGBA } from "../../../../image/doc/index.ts";
import { svgIcon } from "../../../../icons/svg.ts";
import { ICONS } from "../icons.ts";
import type { Editor } from "../editor.ts";
import { CICONS, cssOf, kept, pop, gridKeys, columnsOf, shortId, renameField } from "./creative-common.ts";

export interface GradientPreset {
  id: string;
  name: string;
  gradient: Gradient;
  /** Follows the editor's colors: foreground → background, or foreground → transparent. */
  dynamic?: "fg-bg" | "fg-clear" | undefined;
}
export interface GradientGroup { id: string; name: string; items: GradientPreset[]; builtin?: boolean | undefined }

const stops = (...cs: [number, RGBA][]): Gradient["stops"] => cs.map(([at, color]) => ({ at, color }));
const lin = (s: Gradient["stops"], alpha?: Gradient["alpha"]): Gradient => ({ type: "linear", stops: s, from: [0, 0.5], to: [1, 0.5], relative: true, ...(alpha ? { alpha } : {}) });
const rgb = (hex: number): RGBA => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255, 1];

/** The starting folders (made here). */
export function startGradients(): GradientGroup[] {
  const p = (id: string, name: string, g: Gradient, dynamic?: GradientPreset["dynamic"]): GradientPreset => ({ id, name, gradient: g, ...(dynamic ? { dynamic } : {}) });
  return [
    { id: "basics", name: "Basics", builtin: true, items: [
      p("fg-bg", "Foreground to Background", lin(stops([0, [0, 0, 0, 1]], [1, [1, 1, 1, 1]])), "fg-bg"),
      p("fg-clear", "Foreground to Transparent", lin(stops([0, [0, 0, 0, 1]], [1, [0, 0, 0, 1]]), [{ at: 0, value: 1 }, { at: 1, value: 0 }]), "fg-clear"),
      p("black-white", "Black, White", lin(stops([0, [0, 0, 0, 1]], [1, [1, 1, 1, 1]]))),
      p("white-black", "White, Black", lin(stops([0, [1, 1, 1, 1]], [1, [0, 0, 0, 1]]))),
    ] },
    { id: "vivid", name: "Vivid", builtin: true, items: [
      p("spectrum", "Spectrum", lin(stops([0, rgb(0xff0000)], [0.17, rgb(0xffff00)], [0.33, rgb(0x00ff00)], [0.5, rgb(0x00ffff)], [0.67, rgb(0x0000ff)], [0.83, rgb(0xff00ff)], [1, rgb(0xff0000)]))),
      p("sunset", "Sunset", lin(stops([0, rgb(0x2b1055)], [0.45, rgb(0xd53369)], [1, rgb(0xffb347)]))),
      p("ocean", "Ocean", lin(stops([0, rgb(0x03045e)], [0.5, rgb(0x0077b6)], [1, rgb(0x90e0ef)]))),
      p("neon", "Neon", lin(stops([0, rgb(0x00f5d4)], [0.5, rgb(0x9b5de5)], [1, rgb(0xf15bb5)]))),
      p("fire", "Fire", lin(stops([0, rgb(0x370617)], [0.4, rgb(0xd00000)], [0.75, rgb(0xf48c06)], [1, rgb(0xffdd00)]))),
    ] },
    { id: "soft", name: "Soft", builtin: true, items: [
      p("peach", "Peach", lin(stops([0, rgb(0xffecd2)], [1, rgb(0xfcb69f)]))),
      p("mint", "Mint", lin(stops([0, rgb(0xd4fc79)], [1, rgb(0x96e6a1)]))),
      p("lavender", "Lavender", lin(stops([0, rgb(0xe0c3fc)], [1, rgb(0x8ec5fc)]))),
      p("fog", "Fog", lin(stops([0, rgb(0xf5f7fa)], [1, rgb(0xc3cfe2)]))),
    ] },
  ];
}

/** The gradient a preset gives now (dynamic ones take the current colors). */
export function resolveGradient(ed: Editor, p: GradientPreset): Gradient {
  const fg = untrack(ed.fg), bg = untrack(ed.bg);
  if (p.dynamic === "fg-bg") return { ...p.gradient, stops: stops([0, [...fg] as RGBA], [1, [...bg] as RGBA]) };
  if (p.dynamic === "fg-clear") return { ...p.gradient, stops: stops([0, [...fg] as RGBA], [1, [...fg] as RGBA]), alpha: [{ at: 0, value: 1 }, { at: 1, value: 0 }] };
  return p.gradient;
}

/** Opacity of a gradient at t (0–1) from its alpha stops. */
function alphaAt(g: Gradient, at: number): number {
  const a = g.alpha;
  if (!a?.length) return 1;
  const s = [...a].sort((x, y) => x.at - y.at);
  if (at <= s[0]!.at) return s[0]!.value;
  for (let i = 1; i < s.length; i++) if (at <= s[i]!.at) { const p = s[i - 1]!, q = s[i]!, k = (at - p.at) / Math.max(1e-6, q.at - p.at); return p.value + (q.value - p.value) * k; }
  return s[s.length - 1]!.value;
}

/** CSS of a document gradient (for strips and the GradientEditor): linear → linear, radial → radial, angle → conic. */
export function gradientToCss(g: Gradient, strip = false): string {
  const type: CssGradient["type"] = strip ? "linear" : g.type === "radial" ? "radial" : g.type === "angle" ? "conic" : "linear";
  const dx = g.to[0] - g.from[0], dy = g.to[1] - g.from[1];
  const angle = strip ? 90 : (Math.round((Math.atan2(dy, dx) * 180) / Math.PI + 90) + 360) % 360;
  return gradientCss({ type, angle, stops: [...g.stops].sort((a, b) => a.at - b.at).map((s) => ({ at: s.at * 100, color: cssOf([s.color[0], s.color[1], s.color[2], (s.color[3] ?? 1) * alphaAt(g, s.at)]) })) });
}

/** A document gradient from the GradientEditor's CSS (alpha in the colors becomes opacity stops); null if unreadable. */
export function gradientFromCss(css: string, base: Gradient): Gradient | null {
  const g = parseGradient(css);
  if (!g) return null;
  const list = [...g.stops].sort((a, b) => a.at - b.at).map((s) => ({ at: s.at / 100, c: parseColor(s.color) ?? { r: 0, g: 0, b: 0, a: 1 } }));
  const out: Gradient = {
    ...base,
    type: g.type === "radial" ? "radial" : g.type === "conic" ? "angle" : base.type === "reflected" || base.type === "diamond" ? base.type : "linear",
    stops: list.map((s) => ({ at: s.at, color: [s.c.r / 255, s.c.g / 255, s.c.b / 255, 1] as RGBA })),
  };
  if (list.some((s) => s.c.a < 1)) out.alpha = list.map((s) => ({ at: s.at, value: s.c.a })); else delete out.alpha;
  if (g.type !== "radial") {
    const a = ((g.angle - 90) * Math.PI) / 180;
    out.from = [0.5 - Math.cos(a) / 2, 0.5 - Math.sin(a) / 2];
    out.to = [0.5 + Math.cos(a) / 2, 0.5 + Math.sin(a) / 2];
    out.relative = true;
  }
  return out;
}

type DrawType = Gradient["type"];
const TYPES: { value: DrawType; label: string; icon: unknown }[] = [
  { value: "linear", label: "Linear", icon: CICONS.gLinear },
  { value: "radial", label: "Radial", icon: CICONS.gRadial },
  { value: "angle", label: "Angle", icon: CICONS.gAngle },
  { value: "reflected", label: "Reflected", icon: CICONS.gReflected },
  { value: "diamond", label: "Diamond", icon: CICONS.gDiamond },
];

/** The panel state (kept per editor). */
export function gradientState(ed: Editor) {
  const groups = kept<GradientGroup[]>(ed, "gradients.groups", startGradients);
  const picked = kept<string>(ed, "gradients.picked", () => "fg-bg");
  const target = kept<string>(ed, "gradients.target", () => "");
  const find = (id: string): { g: GradientGroup; p: GradientPreset; i: number } | null => {
    for (const g of untrack(groups)) { const i = g.items.findIndex((x) => x.id === id); if (i >= 0) return { g, p: g.items[i]!, i }; }
    return null;
  };
  const update = (gid: string, fn: (g: GradientGroup) => GradientGroup | null): void => {
    groups.set(untrack(groups).flatMap((g) => { if (g.id !== gid) return [g]; const n = fn(g); return n ? [n] : []; }));
  };
  /** The group new presets go to (an own group, made on first use). */
  const own = (): string => {
    const tg = untrack(target), list = untrack(groups);
    if (tg && list.some((g) => g.id === tg)) return tg;
    const mine = list.find((g) => !g.builtin);
    if (mine) return mine.id;
    const id = shortId("gg");
    groups.set([...list, { id, name: "My Gradients", items: [] }]);
    return id;
  };
  const api = {
    groups, picked, target, find, update, own,
    /** Make a preset the tool's gradient. */
    pick(id: string): void {
      const f = find(id);
      if (!f) return;
      picked.set(id);
      const g = resolveGradient(ed, f.p);
      // "Foreground to Background" follows the colors live: the tool falls back to them without a gradient
      const live = f.p.dynamic === "fg-bg";
      ed.setOption("gradient", live ? null : g, "gradient");
      ed.shared.gradient = live ? undefined : g;
    },
    add(gid: string, p: GradientPreset): void { update(gid, (g) => ({ ...g, items: [...g.items, p] })); },
    remove(id: string): GradientPreset | null {
      const f = find(id);
      if (!f) return null;
      update(f.g.id, (g) => ({ ...g, items: g.items.filter((x) => x.id !== id) }));
      if (untrack(picked) === id) api.pick("fg-bg");
      return f.p;
    },
    rename(id: string, name: string): void {
      const f = find(id);
      if (f) update(f.g.id, (g) => ({ ...g, items: g.items.map((x) => (x.id === id ? { ...x, name } : x)) }));
      else update(id, (g) => ({ ...g, name }));
    },
    set(id: string, gradient: Gradient): void {
      const f = find(id);
      if (!f) return;
      update(f.g.id, (g) => ({ ...g, items: g.items.map((x) => (x.id === id ? { id: x.id, name: x.name, gradient } : x)) }));
      if (untrack(picked) === id) api.pick(id);
    },
  };
  return api;
}

export default function GradientsPanel(ed: Editor): Element {
  const st = gradientState(ed);
  const query = signal("");
  const editing = signal<string | null>(null);
  const renaming = signal<{ id: string; name: string; group: boolean } | null>(null);
  const opened = kept<Record<string, boolean>>(ed, "gradients.open", () => ({ basics: true, vivid: true }));
  // dynamic presets redraw with the colors
  const colors = computed(() => [ed.fg(), ed.bg()]);

  const pick = (p: GradientPreset, el?: Element | null): void => {
    st.pick(p.id);
    pop(ed, el);
    ed.announce(t`Gradient ${t(p.name)}`);
  };
  const remove = (id: string): void => { const p = st.remove(id); if (p) ed.announce(t`Gradient ${t(p.name)} deleted`); if (untrack(editing) === id) editing.set(null); };
  const startRename = (id: string): void => {
    const f = st.find(id);
    if (f) renaming.set({ id, name: t(f.p.name), group: false });
    else { const g = untrack(st.groups).find((x) => x.id === id); if (g) renaming.set({ id, name: t(g.name), group: true }); }
  };
  const create = (): void => {
    const gid = st.own(), fg = untrack(ed.fg), bg = untrack(ed.bg);
    const p: GradientPreset = { id: shortId("gp"), name: t`Gradient ${untrack(st.groups).reduce((n, g) => n + g.items.length, 0) + 1}`, gradient: lin(stops([0, [...fg] as RGBA], [1, [...bg] as RGBA])) };
    st.add(gid, p);
    opened.set({ ...untrack(opened), [gid]: true });
    st.pick(p.id);
    editing.set(p.id);
    ed.announce(t`New gradient from the foreground and background colors`);
  };
  const newGroup = (): void => {
    const id = shortId("gg"), n = untrack(st.groups).filter((g) => !g.builtin).length + 1;
    st.groups.set([...untrack(st.groups), { id, name: t`Group ${n}`, items: [] }]);
    st.target.set(id);
    opened.set({ ...untrack(opened), [id]: true });
    startRename(id);
  };

  const tile = (g: GradientGroup, p: GradientPreset, i: number, first: boolean): unknown => h(Swatch, {
    class: "m-pe-gr-tile", size: "lg", shape: "square", label: () => t(p.name), "m:tip": () => t(p.name),
    color: () => { colors(); return gradientToCss(resolveGradient(ed, p), true); },
    tabindex: first ? "0" : "-1", "data-id": p.id, "data-group": g.id, "data-index": String(i),
    selected: () => st.picked() === p.id,
    onClick: (e: MouseEvent) => pick(p, e.currentTarget as Element),
    onDblClick: () => { st.pick(p.id); editing.set(p.id); },
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); remove(p.id); }
      else if (e.key === "F2") { e.preventDefault(); startRename(p.id); }
      else if (e.key === "Enter" && e.shiftKey) { e.preventDefault(); st.pick(p.id); editing.set(p.id); }
    },
  });

  const matches = (p: GradientPreset): boolean => { const q = query().trim().toLowerCase(); return !q || t(p.name).toLowerCase().includes(q) || p.name.toLowerCase().includes(q); };

  const folder = (g: GradientGroup): unknown => {
    let grid: HTMLElement | undefined;
    const list = computed(() => (st.groups().find((x) => x.id === g.id)?.items ?? []).map((p, i) => ({ p, i })).filter((x) => matches(x.p)));
    return h(Disclosure, {
      class: () => cx("m-pe-c-folder", st.target() === g.id && "is-target"),
      open: () => !!opened()[g.id] || !!query(),
      onToggle: (open: boolean) => { if (open !== !!untrack(opened)[g.id]) opened.set({ ...untrack(opened), [g.id]: open }); },
      title: h("span", { class: "m-pe-c-folder-title" },
        h("span", { class: "m-pe-c-folder-icon", "aria-hidden": "true" }, svgIcon(ICONS.folder)),
        h("span", { class: "m-pe-c-folder-name" }, () => t(st.groups().find((x) => x.id === g.id)?.name ?? g.name)),
        h("span", { class: "m-pe-c-count" }, () => String(list().length))),
      children: () => (list().length
        ? untrack(() => h("div", {
          class: "m-pe-c-tiles m-pe-gr-grid", role: "group", "aria-label": t(g.name), ref: (x: HTMLElement) => { grid = x; },
          onKeyDown: (e: KeyboardEvent) => gridKeys(e, grid, ".m-pe-gr-tile", columnsOf(grid)),
          onFocusIn: () => st.target.set(g.id),
        }, () => list().map((x, k) => untrack(() => tile(g, x.p, x.i, k === 0)))))
        : h("p", { class: "m-pe-c-empty" }, query() ? t`No match` : t`Empty: make one with +`)),
    });
  };

  const ctxItems = (target: Element): readonly import("../../../actions/menu/index.ts").MenuItem[] => {
    const id = target.closest?.("[data-id]")?.getAttribute("data-id");
    const f = id ? st.find(id) : null;
    if (!f) return [];
    return [
      { label: t`Use gradient`, onSelect: () => pick(f.p) },
      { label: t`Edit gradient…`, onSelect: () => { st.pick(f.p.id); editing.set(f.p.id); } },
      { label: t`Duplicate`, onSelect: () => { const gid = st.own(); st.add(gid, { id: shortId("gp"), name: t`${t(f.p.name)} copy`, gradient: resolveGradient(ed, f.p) }); } },
      "-",
      { label: t`Rename gradient…`, onSelect: () => startRename(f.p.id) },
      { label: t`Delete gradient`, danger: true, onSelect: () => remove(f.p.id) },
    ];
  };

  const editor = (): unknown => {
    const id = editing(), f = id ? st.find(id) : null;
    if (!f) return null;
    return untrack(() => h("div", { class: "m-pe-gr-edit", role: "group", "aria-label": t`Edit ${t(f.p.name)}` },
      h("div", { class: "m-pe-c-edit-head" },
        h("span", { class: "m-pe-c-edit-title" }, t`Edit ${t(f.p.name)}`),
        h(IconButton, { icon: ICONS.cancel, size: "xs", variant: "ghost", label: t`Close the editor`, onClick: () => editing.set(null) })),
      h(GradientEditor, {
        output: false, presets: false, preview: false, hint: true,
        value: gradientToCss(resolveGradient(ed, f.p)),
        onChange: (css: string) => { const cur = st.find(f.p.id); const g = cur && gradientFromCss(css, resolveGradient(ed, cur.p)); if (g) st.set(f.p.id, g); },
      })));
  };

  const groupMenu = (): unknown => h(Menu, {
    icon: ICONS.folder, size: "sm", variant: "ghost", label: t`Folders`, placement: "bottom-end",
    items: () => [
      ...st.groups().filter((g) => !g.builtin).map((g) => ({ label: t`Add to ${t(g.name)}`, checked: () => st.target() === g.id, radio: true, onSelect: () => st.target.set(g.id) })),
      { label: t`New group…`, icon: CICONS.folderPlus, onSelect: newGroup },
      { label: t`Rename group…`, icon: CICONS.rename, disabled: () => !st.groups().find((g) => g.id === st.target() && !g.builtin), onSelect: () => startRename(untrack(st.target)) },
      { label: t`Delete group`, icon: ICONS.trash, danger: true, disabled: () => !st.groups().find((g) => g.id === st.target() && !g.builtin), onSelect: () => { const id = untrack(st.target); st.groups.set(untrack(st.groups).filter((g) => g.id !== id)); st.target.set(""); } },
    ],
  });

  const drawType = (): DrawType => (ed.toolOptions()["gradient"]?.["type"] as DrawType | undefined) ?? "linear";

  return h("div", { class: "m-pe-creative m-pe-gradients", role: "region", "aria-label": t`Gradients` },
    h("div", { class: "m-pe-c-toolbar" },
      h(SearchBox, { size: "sm", class: "m-pe-c-search", label: t`Search gradients`, placeholder: t`Name`, value: query, setValue: (v: string) => query.set(v) }),
      h(Segmented<DrawType>, {
        size: "sm", class: "m-pe-gr-types", "aria-label": t`Gradient type`,
        options: TYPES.map((x) => ({ value: x.value, icon: x.icon, title: t(x.label), label: "" })),
        get value() { return drawType(); },
        setValue: (v: DrawType | null) => { if (v) { ed.setOption("type", v, "gradient"); ed.announce(t`${t(TYPES.find((x) => x.value === v)!.label)} gradient`); } },
      })),
    () => { const r = renaming(); return r ? untrack(() => renameField(r.group ? t`Group name` : t`Gradient name`, r.name, (name) => { renaming.set(null); if (name) { st.rename(r.id, name); ed.announce(t`Renamed to ${name}`); } })) : null; },
    h(ContextMenu, { class: "m-pe-c-body", label: t`Gradient`, items: ctxItems, when: (el: Element) => !!el.closest?.("[data-id]") },
      () => (st.groups().length ? st.groups().map((g) => untrack(() => folder(g))) : h(Empty, { size: "sm", title: t`No gradients` }))),
    editor,
    h("div", { class: "m-pe-c-footer" },
      h(Swatch, { size: "sm", shape: "square", color: () => { colors(); const f = st.find(st.picked()); return f ? gradientToCss(resolveGradient(ed, f.p), true) : null; }, label: () => t`Current gradient` }),
      h("span", { class: "m-pe-c-footer-text" }, () => { const f = st.find(st.picked()); return f ? t(f.p.name) : ""; }),
      groupMenu(),
      h(IconButton, { icon: CICONS.edit, size: "sm", variant: "ghost", label: t`Edit gradient`, pressed: () => !!editing(), onClick: () => editing.set(untrack(editing) ? null : untrack(st.picked)) }),
      h(IconButton, { icon: CICONS.rename, size: "sm", variant: "ghost", label: t`Rename gradient`, onClick: () => startRename(untrack(st.picked)) }),
      h(IconButton, { icon: CICONS.plus, size: "sm", variant: "ghost", label: t`New gradient from the colors`, onClick: create }),
      h(IconButton, { icon: ICONS.trash, size: "sm", variant: "ghost", label: t`Delete gradient`, onClick: () => remove(untrack(st.picked)) })));
}
