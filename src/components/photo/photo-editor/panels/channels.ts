// The Channels panel: the composite and its red, green and blue channels (eye and thumbnails from the composite), the
// quick mask channel while quick mask is on, alpha and spot color channels (rename, duplicate, delete, Ctrl+click loads
// as selection) and the bottom bar: load as selection, save selection as channel, new channel, delete.
import { signal, untrack, effect } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { For } from "../../../../dom/for.ts";
import { t } from "../../../../core/i18n.ts";
import { cx } from "../../../../core/util.ts";
import { roving } from "../../../../ui/focus.ts";
import { IconButton } from "../../../actions/icon-button/index.ts";
import { TextInput } from "../../../forms/text-input/index.ts";
import { ContextMenu } from "../../../overlays/context-menu/index.ts";
import { Mask, newId, select, type AlphaChannel, type ImageDocument } from "../../../../image/doc/index.ts";
import { ICONS } from "../icons.ts";
import type { DocEntry, Editor } from "../editor.ts";
import { forActive, compositeThumb, maskThumb, paintPixels, fitSize, soon, canvasEl, chip, cssColor } from "./common.ts";

type Comp = "rgb" | "r" | "g" | "b";
const COMP: { id: Comp; label: string; key: string }[] = [
  { id: "rgb", label: "RGB", key: "2" }, { id: "r", label: "Red", key: "3" }, { id: "g", label: "Green", key: "4" }, { id: "b", label: "Blue", key: "5" },
];

/** Save the selection as a new alpha channel (one undo step); returns it. */
export function saveSelection(ed: Editor): AlphaChannel | null {
  return ed.change("Save Selection", (d) => select.saveToChannel(d, "Alpha")) ?? null;
}
/** Load an alpha channel as the selection (Shift adds, Alt subtracts). */
export function loadChannel(ed: Editor, id: string, op: select.SelectOp = "new"): void {
  ed.change("Load Selection", (d) => select.loadFromChannel(d, id, op));
}

export default function ChannelsPanel(ed: Editor): Element {
  return forActive(ed, "m-pe-channels", t`Channels`, (e) => channelsOf(ed, e));
}

function channelsOf(ed: Editor, e: DocEntry): unknown {
  const doc = e.doc;
  const S = (): number => e.srev();
  /** Which color channels show (view state: the canvas reads ed.shared.channels). */
  const shown = signal<[boolean, boolean, boolean]>((ed.shared.channels as [boolean, boolean, boolean] | undefined) ?? [true, true, true]);
  const activeCh = signal<string | null>(null);
  const renaming = signal<string | null>(null);
  const chans = (): AlphaChannel[] => { S(); return doc.channels; };
  let list!: HTMLElement;
  const setShown = (v: [boolean, boolean, boolean]): void => { shown.set(v); ed.shared.channels = v; doc.invalidate(null, false, true); };
  const ch = (id: string): AlphaChannel | undefined => doc.channels.find((c) => c.id === id);
  const editCh = (label: string, id: string, fn: (c: AlphaChannel, d: ImageDocument) => void): void => {
    ed.change(label, (d) => { d.channels = d.channels.map((c) => (c.id === id ? { ...c } : c)); const c = d.channels.find((x) => x.id === id); if (c) fn(c, d); });
  };

  // ——— thumbnails ———
  const [tw, th] = fitSize(doc.width, doc.height, 64);
  const compThumb = (which: Comp): Element => {
    const c = canvasEl(tw, th, "m-pe-lthumb-img");
    effect(() => {
      e.rev();
      soon(c, () => {
        const px = compositeThumb(doc, tw, th);
        if (which !== "rgb") { const k = which === "r" ? 0 : which === "g" ? 1 : 2; for (let i = 0; i < px.length; i += 4) { const v = px[i + k]!; px[i] = px[i + 1] = px[i + 2] = v; } }
        paintPixels(c, px, tw, th);
      }, 200);
    });
    return c;
  };
  const alphaThumb = (id: string): Element => {
    const c = canvasEl(tw, th, "m-pe-lthumb-img");
    let ver = -1, ref: Mask | null = null;
    effect(() => { e.rev(); const m = ch(id)?.mask; if (m && (m !== ref || m.version !== ver)) { ref = m; ver = m.version; soon(c, () => { const mm = ch(id)?.mask; if (mm) paintPixels(c, maskThumb(mm, tw, th), tw, th, false); }); } });
    return c;
  };

  // ——— rows ———
  const compRow = (x: typeof COMP[number]): Element => {
    const on = (): boolean => (x.id === "rgb" ? shown().every(Boolean) : shown()["rgb".indexOf(x.id)]!);
    const toggle = (): void => {
      const s = untrack(shown);
      if (x.id === "rgb") setShown(s.every(Boolean) ? [true, true, true] : [true, true, true]);
      else { const n = [...s] as [boolean, boolean, boolean]; const k = "rgb".indexOf(x.id); n[k] = !n[k]; if (n.some(Boolean)) setShown(n); }
      ed.announce(t`${t(x.label)}: ${on() ? t`shown` : t`hidden`}`);
    };
    return h("div", {
      class: () => cx("m-pe-lrow m-pe-chrow", activeCh() === null && on() && "is-selected"), role: "option", tabindex: "-1", "data-ch": x.id,
      "aria-selected": () => String(activeCh() === null && on()), "aria-label": t(x.label),
      onClick: () => { activeCh.set(null); setShown(x.id === "rgb" ? [true, true, true] : (["r", "g", "b"].map((k) => k === x.id) as [boolean, boolean, boolean])); ed.announce(t`${t(x.label)} channel`); },
    },
      h("span", { class: "m-pe-leye-cell" }, h(IconButton, { icon: ICONS.eye, size: "sm", variant: "ghost", class: () => cx("m-pe-eye", !on() && "is-off"), tabindex: "-1", label: t`Visibility`, pressed: on, onClick: (ev: MouseEvent) => { ev.stopPropagation(); toggle(); } })),
      h("span", { class: "m-pe-lthumb" }, compThumb(x.id)),
      h("span", { class: "m-pe-lname" }, t(x.label)),
      h("span", { class: "m-pe-chkey" }, `Ctrl+${x.key}`),
    );
  };

  const commitRename = (id: string, v: string): void => {
    renaming.set(null);
    const n = v.trim();
    if (n && n !== ch(id)?.name) { editCh("Channel Name", id, (c) => { c.name = n; }); ed.announce(t`Renamed to ${n}`); }
  };
  const alphaRow = (c: () => AlphaChannel): Element => {
    const id = untrack(c).id;
    const C = (): AlphaChannel | undefined => { S(); return ch(id); };
    return h("div", {
      class: () => cx("m-pe-lrow m-pe-chrow", activeCh() === id && "is-selected is-active", !C()?.visible && "is-hidden"), role: "option", tabindex: "-1", "data-ch": id,
      "aria-selected": () => String(activeCh() === id), "aria-label": () => `${C()?.name ?? ""}${C()?.spot ? `, ${t`spot color`}` : ""}`,
      onClick: (ev: MouseEvent) => {
        if ((ev.target as Element).closest?.("input")) return;
        if (ev.ctrlKey || ev.metaKey) { loadChannel(ed, id, ev.shiftKey ? "add" : ev.altKey ? "subtract" : "new"); ed.announce(t`${C()?.name ?? ""} loaded as selection`); return; }
        activeCh.set(id);
      },
    },
      h("span", { class: "m-pe-leye-cell" }, h(IconButton, {
        icon: ICONS.eye, size: "sm", variant: "ghost", class: () => cx("m-pe-eye", !C()?.visible && "is-off"), tabindex: "-1", label: t`Visibility`, pressed: () => !!C()?.visible,
        onClick: (ev: MouseEvent) => { ev.stopPropagation(); editCh("Channel Visibility", id, (x) => { x.visible = !x.visible; }); },
      })),
      h("span", { class: "m-pe-lthumb" }, alphaThumb(id)),
      () => (C()?.spot ? chip(cssColor(C()!.color), "m-pe-chspot") : null),
      () => (renaming() === id
        ? untrack(() => h(TextInput, {
          size: "sm", class: "m-pe-lrename", "aria-label": t`Channel name`, value: C()?.name ?? "",
          ref: (x: HTMLInputElement) => queueMicrotask(() => { x.focus?.(); x.select?.(); }),
          onKeyDown: (ev: KeyboardEvent) => { ev.stopPropagation(); if (ev.key === "Enter") commitRename(id, (ev.target as HTMLInputElement).value); else if (ev.key === "Escape") renaming.set(null); },
          onBlur: (ev: FocusEvent) => { if (untrack(renaming) === id) commitRename(id, (ev.target as HTMLInputElement).value); },
        }))
        : h("span", { class: "m-pe-lname", onDblclick: (ev: MouseEvent) => { ev.stopPropagation(); renaming.set(id); } }, () => C()?.name ?? "")),
    );
  };

  const quickMaskRow = (): unknown => (ed.quickMask()
    ? h("div", { class: "m-pe-lrow m-pe-chrow is-quickmask", role: "option", tabindex: "-1", "aria-selected": "false", "aria-label": t`Quick Mask` },
      h("span", { class: "m-pe-leye-cell" }), chip("color-mix(in oklab, var(--m-danger) 50%, transparent)", "m-pe-chspot"), h("span", { class: "m-pe-lname" }, h("i", {}, t`Quick Mask`)))
    : null);

  // ——— actions ———
  const newChannel = (): void => {
    const c = ed.change("New Channel", (d) => { const x: AlphaChannel = { id: newId("c"), name: `Alpha ${d.channels.length + 1}`, mask: new Mask(d.width, d.height), visible: false, color: [1, 0, 0, 1], opacity: 0.5 }; d.channels = [...d.channels, x]; return x; });
    if (c) { activeCh.set(c.id); ed.announce(t`${c.name} added`); }
  };
  const duplicate = (id: string): void => {
    const src = ch(id);
    if (!src) return;
    const c = ed.change("Duplicate Channel", (d) => { const x: AlphaChannel = { ...src, id: newId("c"), name: `${src.name} copy`, mask: src.mask.clone() }; d.channels = [...d.channels, x]; return x; });
    if (c) { activeCh.set(c.id); ed.announce(t`${c.name} added`); }
  };
  const remove = (id: string): void => {
    const n = ch(id)?.name ?? "";
    ed.change("Delete Channel", (d) => { d.channels = d.channels.filter((c) => c.id !== id); });
    if (untrack(activeCh) === id) activeCh.set(null);
    ed.announce(t`${n} deleted`);
  };
  const save = (): void => { const c = saveSelection(ed); if (c) { activeCh.set(c.id); ed.announce(t`Selection saved as ${c.name}`); } };
  const load = (): void => { const id = untrack(activeCh); if (id) { loadChannel(ed, id); ed.announce(t`${ch(id)?.name ?? ""} loaded as selection`); } };

  const keydown = (ev: KeyboardEvent): void => {
    if ((ev.target as Element).closest?.("input")) return;
    const items = [...list.querySelectorAll<HTMLElement>("[role=option]")];
    if (roving(ev, items)) { ev.preventDefault(); ev.stopPropagation(); return; }
    const id = untrack(activeCh);
    if (!id) return;
    if (ev.key === "Delete" || ev.key === "Backspace") remove(id);
    else if (ev.key === "F2") renaming.set(id);
    else if (ev.key === "Enter") (ev.target as HTMLElement).click?.();
    else return;
    ev.preventDefault(); ev.stopPropagation();
  };

  list = h("div", { class: "m-pe-ltree m-pe-chlist", role: "listbox", "aria-label": t`Channels`, tabindex: "0", onKeydown: keydown },
    ...COMP.map(compRow),
    quickMaskRow,
    h(For, { each: chans, key: "id", children: alphaRow }),
  ) as HTMLElement;

  const context = (el: Element): ReturnType<Parameters<typeof ContextMenu>[0]["items"]> => {
    const id = (el.closest?.("[data-ch]") as HTMLElement | null)?.dataset.ch;
    if (!id || !ch(id)) return [];
    activeCh.set(id);
    return [
      { label: t`Load as Selection`, onSelect: () => loadChannel(ed, id) },
      { label: t`Rename Channel`, onSelect: () => renaming.set(id) },
      { label: t`Duplicate Channel`, onSelect: () => duplicate(id) },
      { label: t`Delete Channel`, danger: true, onSelect: () => remove(id) },
    ];
  };

  return [
    h(ContextMenu, { label: t`Channel`, items: context, class: "m-pe-lscroll", children: list }),
    h("div", { class: "m-pe-pbar", role: "toolbar", "aria-label": t`Channel actions` },
      h(IconButton, { icon: ICONS.marqueeEllipse, size: "sm", variant: "ghost", label: t`Load channel as selection`, onClick: load, disabled: () => !activeCh() }),
      h(IconButton, { icon: ICONS.mask, size: "sm", variant: "ghost", label: t`Save selection as channel`, onClick: save, disabled: () => { e.rev(); return !doc.selection; } }),
      h(IconButton, { icon: ICONS.layers, size: "sm", variant: "ghost", label: t`Duplicate channel`, onClick: () => { const id = untrack(activeCh); if (id) duplicate(id); }, disabled: () => !activeCh() }),
      h(IconButton, { icon: ICONS.newLayer, size: "sm", variant: "ghost", label: t`New channel`, onClick: newChannel }),
      h(IconButton, { icon: ICONS.trash, size: "sm", variant: "ghost", label: t`Delete channel`, onClick: () => { const id = untrack(activeCh); if (id) remove(id); }, disabled: () => !activeCh() }),
    ),
  ];
}
