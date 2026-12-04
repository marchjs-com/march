// View, Window, File and Help dialogs: New Guide, New Guide Layout, Presentation (the open documents full screen),
// Reset Workspace, File Info, About and the command palette (search every editor command, run it with Enter).
import { signal, effect, untrack } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { t } from "../../../../core/i18n.ts";
import { formatKey } from "../../../../ui/key-label.ts";
import { rank } from "../../../../ui/fold.ts";
import { Button } from "../../../actions/button/index.ts";
import { SearchBox } from "../../../forms/search-box/index.ts";
import { Textarea } from "../../../forms/textarea/index.ts";
import { ListRow } from "../../../data/list-row/index.ts";
import { Kbd } from "../../../typography/kbd/index.ts";
import { Empty } from "../../../feedback/empty/index.ts";
import { listNav } from "../../../../behaviors/list-nav/index.ts";
import { newId, type ImageDocument, type Guide } from "../../../../image/doc/index.ts";
import type { Editor, EditorCommand } from "../editor.ts";
import type { DialogRequest, DialogContext } from "./index.ts";
import { dialog, choose, preview, livePreview, previewToggle, row, numRow, pickRow, textRow, check, seg, section, lengthRow, paint, thumbBytes, nothing, type Opt, type Unit } from "./kit.ts";
import { fileInfo, type FileInfo } from "./adapters.ts";

const opts = <T extends string>(o: [T, string][]): Opt<T>[] => o.map(([value, label]) => ({ value, label }));

export default function viewDialogs(ed: Editor, req: DialogRequest, _ctx: DialogContext): Promise<unknown> | undefined {
  switch (req.what) {
    case "palette": return paletteDialog(ed);
    case "about": return aboutDialog(ed);
    case "resetWorkspace": return resetDialog(ed);
    case "presentation": return presentationDialog(ed);
  }
  const doc = ed.doc;
  if (!doc) { nothing(ed, req.what); return undefined; }
  if (req.what === "newGuide") return newGuideDialog(ed, doc);
  if (req.what === "guideLayout") return guideLayoutDialog(ed, doc);
  if (req.what === "fileInfo") return fileInfoDialog(ed, doc);
  return undefined;
}

// ——— guides ———

function newGuideDialog(ed: Editor, doc: ImageDocument): Promise<unknown> {
  const axis = signal<"x" | "y">("y"), pos = signal(Math.round(doc.height / 2)), unit = signal<Unit>("px"), on = signal(true);
  const live = livePreview(preview(doc, "New Guide", () => { doc.guides = [...doc.guides, { id: newId("g"), axis: untrack(axis), pos: untrack(pos) }]; }), () => on(), () => [axis(), pos()]);
  return dialog(ed, {
    title: t`New Guide`, size: "sm", live, extra: () => previewToggle(on),
    onOk: () => { live.onOk(); ed.announce(t`Guide at ${Math.round(untrack(pos))} px`); return true; },
    body: () => [
      row(t`Orientation`, () => seg(axis, opts<"x" | "y">([["y", t`Horizontal`], ["x", t`Vertical`]]), t`Orientation`)),
      lengthRow(t`Position`, pos, unit, () => doc.dpi, { base: () => (axis() === "x" ? doc.width : doc.height), percent: true, min: -1e6 }),
    ],
  });
}

interface Track { on: boolean; count: number; size: number; gutter: number }
/** Edges of `count` tracks of `size` (0: fill) with `gutter` between them, centered in [a, b]. */
export function trackEdges(a: number, b: number, t: Track): number[] {
  if (!t.on || t.count < 1) return [];
  const n = Math.round(t.count), g = Math.max(0, t.gutter), avail = b - a;
  const w = t.size > 0 ? t.size : (avail - g * (n - 1)) / n;
  let x = a + (avail - (w * n + g * (n - 1))) / 2;
  const out: number[] = [];
  for (let i = 0; i < n; i++) { out.push(x, x + w); x += w + g; }
  return out;
}

/** The guides of a layout (margins, columns, rows), rounded to 1/100 px, without duplicates. */
export function layoutGuides(doc: ImageDocument, cols: Track, rows: Track, margin: { on: boolean; top: number; left: number; bottom: number; right: number }): Guide[] {
  const m = margin.on ? margin : { top: 0, left: 0, bottom: 0, right: 0 };
  const x0 = m.left, x1 = doc.width - m.right, y0 = m.top, y1 = doc.height - m.bottom;
  const xs = [...(margin.on ? [x0, x1] : []), ...trackEdges(x0, x1, cols)], ys = [...(margin.on ? [y0, y1] : []), ...trackEdges(y0, y1, rows)];
  const uniq = (v: number[]): number[] => [...new Set(v.map((p) => Math.round(p * 100) / 100))];
  return [...uniq(xs).map((pos) => ({ id: newId("g"), axis: "x" as const, pos })), ...uniq(ys).map((pos) => ({ id: newId("g"), axis: "y" as const, pos }))];
}

function guideLayoutDialog(ed: Editor, doc: ImageDocument): Promise<unknown> {
  const track = (on: boolean, count: number, gutter: number) => ({ on: signal(on), count: signal(count), size: signal(0), gutter: signal(gutter) });
  const c = track(true, 8, 20), r = track(false, 1, 0);
  const mOn = signal(false), top = signal(0), left = signal(0), bottom = signal(0), right = signal(0), clear = signal(true), on = signal(true);
  const read = (x: typeof c): Track => ({ on: x.on(), count: x.count(), size: x.size(), gutter: x.gutter() });
  const guides = (): Guide[] => layoutGuides(doc, read(c), read(r), { on: mOn(), top: top(), left: left(), bottom: bottom(), right: right() });
  const live = livePreview(preview(doc, "New Guide Layout", () => { const g = untrack(guides); doc.guides = untrack(clear) ? g : [...doc.guides, ...g]; }), () => on(), () => [guides(), clear()]);
  const block = (label: string, x: typeof c, size: string): unknown => section(label,
    row(label, () => check(x.on, label)),
    numRow(t`Number`, x.count, { min: 1, max: 100, disabled: () => !x.on() }),
    numRow(size, x.size, { min: 0, max: 10000, suffix: "px", disabled: () => !x.on() }),
    numRow(t`Gutter`, x.gutter, { min: 0, max: 10000, suffix: "px", disabled: () => !x.on() }));
  return dialog(ed, {
    title: t`New Guide Layout`, size: "md", class: "m-pe-guidelayout", live, extra: () => previewToggle(on),
    onOk: () => { live.onOk(); ed.announce(t`${doc.guides.length} guides`); return true; },
    body: () => [
      h("div", { class: "m-pe-dlg-cols" }, block(t`Columns`, c, t`Width`), block(t`Rows`, r, t`Height`)),
      section(t`Margin`, row(t`Margin`, () => check(mOn, t`Margin`)),
        h("div", { class: "m-pe-dlg-grid" },
          numRow(t`Top`, top, { min: 0, suffix: "px", disabled: () => !mOn() }), numRow(t`Left`, left, { min: 0, suffix: "px", disabled: () => !mOn() }),
          numRow(t`Bottom`, bottom, { min: 0, suffix: "px", disabled: () => !mOn() }), numRow(t`Right`, right, { min: 0, suffix: "px", disabled: () => !mOn() }))),
      row(t`Clear existing guides`, () => check(clear, t`Clear existing guides`)),
    ],
  });
}

// ——— presentation ———

function presentationDialog(ed: Editor): Promise<unknown> | undefined {
  const list = untrack(ed.docs);
  if (!list.length) { nothing(ed, t`Presentation`); return undefined; }
  const i = signal(Math.max(0, list.findIndex((e) => e.id === untrack(ed.activeId))));
  let canvas: HTMLCanvasElement | undefined;
  const go = (d: number): void => { i.set((untrack(i) + d + list.length) % list.length); ed.announce(list[untrack(i)]!.doc.name); };
  return dialog(ed, {
    title: t`Presentation`, size: "full", class: "m-pe-present", ok: false, cancel: t`Close`,
    extra: () => [
      h(Button, { size: "sm", variant: "secondary", disabled: list.length < 2, onClick: () => go(-1) }, t`Previous`),
      h(Button, { size: "sm", variant: "secondary", disabled: list.length < 2, onClick: () => go(1) }, t`Next`),
    ],
    body: () => {
      effect(() => { const e = list[i()]!; if (canvas) { const tb = thumbBytes(e.doc, 1600); paint(canvas, tb.bytes, tb.w, tb.h); } });
      return h("div", {
        class: "m-pe-present-stage", tabindex: "0", role: "group", "aria-roledescription": t`slides`, "data-autofocus": "",
        "aria-label": () => t`${list[i()]!.doc.name}, ${i() + 1} of ${list.length}`,
        onKeyDown: (e: KeyboardEvent) => { if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") { e.preventDefault(); go(1); } else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); go(-1); } },
      },
      h("canvas", { class: "m-pe-present-canvas", ref: (c: HTMLCanvasElement) => { canvas = c; const tb = thumbBytes(list[untrack(i)]!.doc, 1600); paint(c, tb.bytes, tb.w, tb.h); }, role: "img", "aria-label": () => list[i()]!.doc.name }),
      h("p", { class: "m-pe-present-cap", "aria-live": "polite" }, () => `${list[i()]!.doc.name} · ${i() + 1} / ${list.length}`));
    },
  });
}

// ——— workspace, file info, about ———

async function resetDialog(ed: Editor): Promise<unknown> {
  const a = await choose(ed, t`Reset Workspace`, t`Put every panel back where the ${ed.workspace.peek()} workspace has it?`, [{ value: "cancel", label: t`Cancel` }, { value: "reset", label: t`Reset`, variant: "primary" }]);
  if (a !== "reset") return undefined;
  ed.uiHidden.set(false);
  ed.screenMode.set("standard");
  (ed.shared.dock as { reset?: () => void } | undefined)?.reset?.();
  (ed.shared.resetWorkspace as (() => void) | undefined)?.();
  ed.announce(t`Workspace reset`);
  return true;
}

function fileInfoDialog(ed: Editor, doc: ImageDocument): Promise<unknown> {
  const i = fileInfo(doc);
  const title = signal(i.title ?? doc.name), author = signal(i.author ?? ""), description = signal(i.description ?? ""), keywords = signal(i.keywords ?? "");
  const status = signal<NonNullable<FileInfo["status"]>>(i.status ?? "unknown"), copyright = signal(i.copyright ?? "");
  return dialog(ed, {
    title: t`File Info`, size: "md", class: "m-pe-fileinfo",
    onOk: () => {
      const next: FileInfo = { title: untrack(title), author: untrack(author), description: untrack(description), keywords: untrack(keywords), status: untrack(status), copyright: untrack(copyright) };
      if (JSON.stringify(next) !== JSON.stringify(i)) doc.change("File Info", () => { doc.meta = { ...doc.meta, info: next }; });
      return true;
    },
    body: () => [
      section(t`Description`,
        textRow(t`Document title`, title), textRow(t`Author`, author),
        row(t`Description`, () => h(Textarea, { rows: 3, get value() { return description(); }, setValue: (v: string) => description.set(v) })),
        textRow(t`Keywords`, keywords, t`separated by commas`)),
      section(t`Copyright`,
        pickRow(t`Copyright status`, status, opts<NonNullable<FileInfo["status"]>>([["unknown", t`Unknown`], ["copyrighted", t`Copyrighted`], ["public", t`Public Domain`]])),
        textRow(t`Copyright notice`, copyright)),
      section(t`Image`, h("dl", { class: "m-pe-info-list" },
        h("dt", {}, t`Size`), h("dd", {}, `${doc.width} × ${doc.height} px`),
        h("dt", {}, t`Resolution`), h("dd", {}, t`${doc.dpi} ppi`),
        h("dt", {}, t`Mode`), h("dd", {}, `${doc.mode.toUpperCase()} · ${doc.depth} bit`),
        h("dt", {}, t`Profile`), h("dd", {}, doc.profile),
        h("dt", {}, t`Layers`), h("dd", {}, String(doc.all().length)))),
    ],
  });
}

function aboutDialog(ed: Editor): Promise<unknown> {
  return dialog(ed, {
    title: t`About Photo Editor`, size: "sm", class: "m-pe-about", cancel: false, ok: t`Close`,
    body: () => h("div", { class: "m-pe-about-body" },
      h("p", { class: "m-pe-about-name" }, t`Photo Editor`),
      h("p", { class: "m-pe-dlg-msg" }, t`A layered photo editor built with March: tiled 8, 16 and 32-bit layers, masks, styles, selections, adjustment layers and a pressure brush engine, all running in the browser.`),
      h("p", { class: "m-pe-dlg-note" }, t`${ed.commands.size} commands · ${ed.tools().length} tools · ${untrack(ed.docs).length} open documents`)),
  });
}

// ——— command palette ———

interface PaletteItem { cmd: EditorCommand; title: string; keywords: string; path: string }
/** Every enabled command with its translated name and menu path. */
export function paletteItems(ed: Editor): PaletteItem[] {
  return [...ed.commands.values()].filter((c) => c.label && !c.id.startsWith("layer.blend.") && ed.can(c.id)).map((c) => {
    const path = c.menu ? c.menu.split("/").map((m) => t(m)).join(" › ") : "";
    return { cmd: c, title: t(c.label), keywords: `${c.label} ${c.menu ?? ""} ${c.keywords ?? ""} ${c.id}`, path };
  });
}

function paletteDialog(ed: Editor): Promise<unknown> {
  const q = signal(""), active = signal(0), all = paletteItems(ed);
  const found = (): PaletteItem[] => (q().trim() ? rank(q().trim(), all).map((r) => r.item) : all).slice(0, 60);
  let run: (c: EditorCommand) => void = () => {};
  const nav = listNav({ count: () => found().length, active, onPick: (i) => { const it = untrack(found)[i]; if (it) run(it.cmd); } });
  const optId = (i: number): string => `m-pe-pal-${i}`;
  return dialog<string>(ed, {
    title: t`Search Commands`, size: "md", class: "m-pe-palette", ok: false, cancel: false,
    body: (_ok, close) => {
      run = (c) => { close(c.id); queueMicrotask(() => ed.run(c.id)); };
      effect(() => { q(); untrack(() => active.set(0)); });
      // the search field owns the list (combobox pattern): it points at the highlighted option
      const wrap = signal<HTMLElement | null>(null);
      effect(() => {
        const id = found().length ? optId(active()) : null, inp = wrap()?.querySelector("input");
        if (!inp) return;
        inp.setAttribute("aria-controls", "m-pe-pal-list");
        if (id) inp.setAttribute("aria-activedescendant", id); else inp.removeAttribute("aria-activedescendant");
      });
      return h("div", {
        class: "m-pe-pal", ref: (el: HTMLElement) => { queueMicrotask(() => wrap.set(el)); },
        onKeyDown: (e: KeyboardEvent) => { if (nav(e)) { e.preventDefault(); globalThis.document?.getElementById(optId(untrack(active)))?.scrollIntoView?.({ block: "nearest" }); } },
      },
      h(SearchBox, { size: "sm", value: q, label: t`Search commands`, placeholder: t`Search commands`, shortcut: false }),
      () => (found().length ? h("div", { class: "m-pe-pal-list", id: "m-pe-pal-list", role: "listbox", "aria-label": t`Commands` },
        found().map((it, i) => h(ListRow, {
          id: optId(i), role: "option", size: "sm", class: "m-pe-pal-row", "aria-selected": () => (active() === i ? "true" : "false"), active: () => active() === i,
          title: it.title, sub: it.path, trail: ed.keyOf(it.cmd.id) ? h(Kbd, { keys: ed.keyOf(it.cmd.id)!, "aria-label": formatKey(ed.keyOf(it.cmd.id)!) }) : null,
          onClick: () => run(it.cmd),
        }))) : h(Empty, { size: "sm", title: t`No command matches “${q()}”` })));
    },
  });
}
