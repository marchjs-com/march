// The History panel: snapshots on top (the opening state first), then every history step. A click on a step goes to
// the state after it (later steps stay, dimmed, until a new change drops them); a click on a snapshot reverts to it
// (one undoable step). The column on the start side picks the history brush's source. The bar makes a new document
// from the current state, takes a snapshot, and deletes the chosen snapshot or the chosen step with the ones after it.
import { signal, untrack, onCleanup } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { For } from "../../../../dom/for.ts";
import { t } from "../../../../core/i18n.ts";
import { cx } from "../../../../core/util.ts";
import { roving } from "../../../../ui/focus.ts";
import { play } from "../../../../motion/play.ts";
import { IconButton } from "../../../actions/icon-button/index.ts";
import { TextInput } from "../../../forms/text-input/index.ts";
import { ContextMenu } from "../../../overlays/context-menu/index.ts";
import type { MenuItem } from "../../../actions/menu/index.ts";
import { svgIcon, defineIcon, type IconDef } from "../../../../icons/svg.ts";
import { saveDocument, loadDocument, type ImageDocument, type Snapshot, type Step } from "../../../../image/doc/index.ts";
import { ICONS } from "../icons.ts";
import type { DocEntry, Editor } from "../editor.ts";
import { forActive, moving } from "./common.ts";
import { isActivateKey } from "../../../../ui/behave.ts";

const HICONS = {
  snapshot: defineIcon("pe-h-snapshot", ["b:3,7,18,13,2", "o:12,13.5,3.5", "M8 7l1.5-3h5L16 7"]),
  newDoc: defineIcon("pe-h-newdoc", ["M6 3h8l4 4v14H6z", "M14 3v4h4", "M12 11v6", "M9 14h6"]),
  step: defineIcon("pe-h-step", ["o:12,12,2.5"]),
};
const KIND_ICONS: [string, IconDef][] = [
  ["select", ICONS.marqueeRect], ["path", ICONS.paths], ["mask", ICONS.mask], ["type", ICONS.type], ["shape", ICONS.shape],
  ["filter", ICONS.adjust], ["snapshot", HICONS.snapshot], ["brush", ICONS.brush], ["eraser", ICONS.eraser], ["gradient", ICONS.gradient],
  ["bucket", ICONS.bucket], ["stamp", ICONS.stamp], ["move", ICONS.move], ["crop", ICONS.crop], ["transform", ICONS.transform],
];
/** The icon of a step: its tool or command kind. */
export function stepIcon(s: Pick<Step, "kind" | "label">): IconDef {
  const k = `${s.kind ?? ""} ${s.label}`.toLowerCase();
  return KIND_ICONS.find(([key]) => k.includes(key))?.[1] ?? HICONS.step;
}

/** Take a snapshot of the current state (not a history step: snapshots live beside the history). */
export function takeSnapshot(doc: ImageDocument, name?: string): Snapshot {
  const s = doc.history.snapshot(name ?? `Snapshot ${doc.history.snapshots.length + 1}`);
  doc.invalidate(null, true);
  return s;
}
/** Go to the state after `n` steps (0: the opening state). */
export function goTo(doc: ImageDocument, n: number): void { doc.history.jump(n); }
/** Delete step `i` and every step after it (the state goes back to before it). */
export function deleteSteps(doc: ImageDocument, i: number): void {
  const hs = doc.history;
  if (i < 0 || i >= hs.steps.length) return;
  if (hs.index > i) hs.jump(i);
  hs.steps.length = i;
  if (hs.brushSource?.step != null && hs.brushSource.step > i) hs.brushSource = null;
  doc.invalidate(null, true);
}
export function deleteSnapshot(doc: ImageDocument, id: number): void {
  const hs = doc.history;
  hs.snapshots = hs.snapshots.filter((s) => s.id !== id);
  if (hs.brushSource?.snapshot === id) hs.brushSource = null;
  doc.invalidate(null, true);
}
/** History brush source: a snapshot, a step count (0: opening state) or null (opening state). */
export function setBrushSource(doc: ImageDocument, src: { snapshot: number } | { step: number } | null): void {
  doc.history.brushSource = src;
  doc.invalidate(null, true);
}
/** A new document holding the current state (File › New from the History panel). */
export async function documentFromState(ed: Editor, doc: ImageDocument): Promise<DocEntry> {
  const copy = await loadDocument(await saveDocument(doc));
  copy.name = t`${doc.name} copy`;
  copy.history.clear();
  copy.dirtySinceSave = true;
  return ed.addDoc(copy);
}

export default function HistoryPanel(ed: Editor): Element {
  return forActive(ed, "m-pe-history", t`History`, (e) => historyOf(ed, e));
}

type Item = { key: string; kind: "open" } | { key: string; kind: "snap"; snap: Snapshot } | { key: string; kind: "step"; step: Step; n: number };

function historyOf(ed: Editor, e: DocEntry): unknown {
  const doc = e.doc, hs = doc.history;
  const R = (): number => e.rev();
  /** The row chosen for Delete (a snapshot or a step). */
  const chosen = signal<string | null>(null);
  const renaming = signal<number | null>(null);
  let list!: HTMLElement;

  const items = (): Item[] => {
    R();
    return [
      { key: "open", kind: "open" },
      ...hs.snapshots.map((snap): Item => ({ key: `s${snap.id}`, kind: "snap", snap })),
      ...hs.steps.map((step, i): Item => ({ key: `t${step.id}`, kind: "step", step, n: i + 1 })),
    ];
  };
  const isSource = (it: Item): boolean => {
    R();
    const b = hs.brushSource;
    if (it.kind === "open") return !b || (b.snapshot == null && (b.step ?? 0) === 0);
    if (it.kind === "snap") return b?.snapshot === it.snap.id;
    return b?.snapshot == null && b?.step === it.n;
  };
  const current = (it: Item): boolean => { R(); return it.kind === "step" ? hs.index === it.n : it.kind === "open" ? hs.index === 0 : false; };
  const undone = (it: Item): boolean => { R(); return it.kind === "step" && it.n > hs.index; };
  const name = (it: Item): string => (it.kind === "open" ? doc.name : it.kind === "snap" ? it.snap.name : t(it.step.label));

  const activate = (it: Item): void => {
    chosen.set(it.key);
    if (it.kind === "snap") { hs.revert(it.snap.id); ed.announce(t`Reverted to ${it.snap.name}`); return; }
    const n = it.kind === "open" ? 0 : it.n;
    if (n === hs.index) return;
    goTo(doc, n);
    ed.announce(n === 0 ? t`Opening state` : t`State after ${name(it)}`);
  };
  const source = (it: Item): void => {
    setBrushSource(doc, it.kind === "snap" ? { snapshot: it.snap.id } : { step: it.kind === "open" ? 0 : it.n });
    ed.announce(t`History brush source: ${name(it)}`);
  };
  const snapshot = (): void => {
    const s = takeSnapshot(doc);
    chosen.set(`s${s.id}`);
    ed.announce(t`${s.name} taken`);
    if (moving(ed)) queueMicrotask(() => { const el = list?.querySelector(`[data-key="s${s.id}"]`); if (el) play(el, { opacity: [0, 1], transform: ["translateY(-4px)", "none"] }, { duration: 180, easing: "out", fill: "none" }); });
  };
  const remove = (): void => {
    const k = untrack(chosen);
    const it = untrack(items).find((x) => x.key === k);
    if (!it || it.kind === "open") return;
    if (it.kind === "snap") { deleteSnapshot(doc, it.snap.id); ed.announce(t`${it.snap.name} deleted`); }
    else { const n = hs.steps.length - it.n + 1; deleteSteps(doc, it.n - 1); ed.announce(n > 1 ? t`${n} steps deleted` : t`${name(it)} deleted`); }
    chosen.set(null);
  };
  const newDoc = (): void => { void documentFromState(ed, doc).then((x) => ed.announce(t`${x.doc.name} opened`)); };
  const commitRename = (id: number, v: string): void => {
    renaming.set(null);
    const s = hs.snapshots.find((x) => x.id === id);
    if (s && v.trim() && v.trim() !== s.name) { s.name = v.trim(); doc.invalidate(null, true); ed.announce(t`Renamed to ${s.name}`); }
  };

  const row = (x: () => Item): Element => {
    const it = untrack(x);
    const sn = it.kind === "snap" ? it.snap.id : null;
    return h("div", {
      class: () => cx("m-pe-lrow m-pe-hrow", `is-${it.kind}`, current(it) && "is-selected is-active", undone(it) && "is-undone", chosen() === it.key && "is-chosen"),
      role: "option", "data-key": it.key, tabindex: () => (current(it) ? "0" : "-1"),
      "aria-selected": () => String(current(it)),
      "aria-label": () => `${name(it)}${it.kind === "snap" ? `, ${t`snapshot`}` : ""}${undone(it) ? `, ${t`undone`}` : ""}${isSource(it) ? `, ${t`history brush source`}` : ""}`,
      onClick: (ev: MouseEvent) => { if (!(ev.target as Element).closest?.("input, button")) activate(it); },
    },
      h("span", { class: "m-pe-hsrc" }, h(IconButton, {
        icon: ICONS.historyBrush, size: "sm", variant: "ghost", tabindex: "-1", class: () => cx("m-pe-hsrc-btn", !isSource(it) && "is-off"),
        label: t`Set the history brush source`, pressed: () => isSource(it), onClick: (ev: MouseEvent) => { ev.stopPropagation(); source(it); },
      })),
      h("span", { class: "m-pe-hicon", "aria-hidden": "true" }, svgIcon(it.kind === "snap" ? HICONS.snapshot : it.kind === "open" ? ICONS.history : stepIcon(it.step), "m-svg")),
      () => (sn != null && renaming() === sn
        ? untrack(() => h(TextInput, {
          size: "sm", class: "m-pe-lrename", "aria-label": t`Snapshot name`, value: it.kind === "snap" ? it.snap.name : "",
          ref: (el: HTMLInputElement) => queueMicrotask(() => { el.focus?.(); el.select?.(); }),
          onKeyDown: (ev: KeyboardEvent) => { ev.stopPropagation(); if (ev.key === "Enter") commitRename(sn, (ev.target as HTMLInputElement).value); else if (ev.key === "Escape") renaming.set(null); },
          onBlur: (ev: FocusEvent) => { if (untrack(renaming) === sn) commitRename(sn, (ev.target as HTMLInputElement).value); },
        }))
        : h("span", { class: "m-pe-lname", onDblClick: (ev: MouseEvent) => { if (sn != null) { ev.stopPropagation(); renaming.set(sn); } } }, () => { R(); return name(it); })),
    );
  };

  const keydown = (ev: KeyboardEvent): void => {
    if ((ev.target as Element).closest?.("input")) return;
    const rows = [...list.querySelectorAll<HTMLElement>("[role=option]")];
    const to = roving(ev, rows);
    if (to) { ev.stopPropagation(); chosen.set(to.dataset.key ?? null); return; }
    const k = (ev.target as HTMLElement).dataset?.key;
    const it = untrack(items).find((x) => x.key === k);
    if (!it) return;
    if (isActivateKey(ev)) activate(it);
    else if (ev.key === "Delete" || ev.key === "Backspace") { chosen.set(it.key); remove(); }
    else if (ev.key === "F2" && it.kind === "snap") renaming.set(it.snap.id);
    else return;
    ev.preventDefault(); ev.stopPropagation();
  };

  list = h("div", { class: "m-pe-ltree m-pe-hlist", role: "listbox", "aria-label": t`History states`, onKeyDown: keydown },
    h(For, { each: items, key: "key", children: row }),
  ) as HTMLElement;

  // keep the current state in view
  const scrollToCurrent = (): void => { queueMicrotask(() => (list.querySelector(".m-pe-hrow.is-active") as HTMLElement | null)?.scrollIntoView?.({ block: "nearest" })); };
  onCleanup(doc.on(() => scrollToCurrent()));

  const context = (el: Element): readonly MenuItem[] => {
    const k = (el.closest?.("[data-key]") as HTMLElement | null)?.dataset.key;
    const it = untrack(items).find((x) => x.key === k);
    if (!it) return [];
    chosen.set(it.key);
    return [
      { label: t`Go to this state`, onSelect: () => activate(it) },
      { label: t`Set as history brush source`, onSelect: () => source(it) }, "-",
      { label: t`New Snapshot`, onSelect: snapshot },
      ...(it.kind === "snap" ? [{ label: t`Rename Snapshot`, onSelect: () => renaming.set(it.snap.id) }] : []),
      { label: t`New Document from State`, onSelect: newDoc }, "-",
      { label: it.kind === "snap" ? t`Delete Snapshot` : t`Delete`, danger: true, disabled: it.kind === "open", onSelect: remove },
    ];
  };

  return [
    h(ContextMenu, { label: t`History`, items: context, class: "m-pe-lscroll", children: list }),
    h("div", { class: "m-pe-pbar", role: "toolbar", "aria-label": t`History actions` },
      h("span", { class: "m-pe-hcount", "aria-live": "polite" }, () => { R(); return t`${hs.index} / ${hs.steps.length}`; }),
      h(IconButton, { icon: HICONS.newDoc, size: "sm", variant: "ghost", label: t`New document from current state`, onClick: newDoc }),
      h(IconButton, { icon: HICONS.snapshot, size: "sm", variant: "ghost", label: t`New snapshot`, onClick: snapshot }),
      h(IconButton, { icon: ICONS.trash, size: "sm", variant: "ghost", label: t`Delete`, onClick: remove, disabled: () => { const k = chosen(); return !k || k === "open" || !items().some((x) => x.key === k); } }),
    ),
  ];
}
