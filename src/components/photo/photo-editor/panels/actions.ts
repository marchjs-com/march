// The Actions panel: action sets (folders) holding actions holding steps, from the doc actions core
// (src/image/doc/actions.ts). Play the chosen action (from the chosen step), record into it (editor commands and the
// core's commands become steps), stop; new set, new action, delete; switch steps on and off, make a dialog step
// modal; import and export sets as .json. The sets live in ed.shared.actionSets (a signal) and in local storage.
import { signal, untrack, onCleanup, type Signal } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { For } from "../../../../dom/for.ts";
import { t } from "../../../../core/i18n.ts";
import { cx } from "../../../../core/util.ts";
import { roving } from "../../../../ui/focus.ts";
import { IconButton } from "../../../actions/icon-button/index.ts";
import { Menu, type MenuItem } from "../../../actions/menu/index.ts";
import { Checkbox } from "../../../forms/checkbox/index.ts";
import { TextInput } from "../../../forms/text-input/index.ts";
import { Chevron } from "../../../actions/chevron/index.ts";
import { defineIcon } from "../../../../icons/svg.ts";
import {
  builtinActions, newAction, newActionSet, play as playAction, startRecording, stopRecording, isRecording, stepLabel,
  exportActionSets, importActionSets, registerCommand, getCommand, commandStep,
  type Action, type ActionSet, type ActionStep,
} from "../../../../image/doc/index.ts";
import { ICONS } from "../icons.ts";
import type { Editor } from "../editor.ts";
import { forActive, moving } from "./common.ts";

const AICONS = {
  play: defineIcon("pe-a-play", ["M8 5v14l11-7z"]),
  record: defineIcon("pe-a-record", ["o:12,12,6"]),
  stop: defineIcon("pe-a-stop", ["b:6,6,12,12,1"]),
  folder: defineIcon("pe-a-folder", ["M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z", "M12 10v6", "M9 13h6"]),
  more: defineIcon("pe-a-more", ["o:5,12,1", "o:12,12,1", "o:19,12,1"]),
};
const STORE = "march.photo-editor.actions";

/** The editor's action sets (created with the Default Actions set on first use). */
export function actionSets(ed: Editor): Signal<ActionSet[]> {
  let s = ed.shared.actionSets as Signal<ActionSet[]> | undefined;
  if (!s) {
    let init: ActionSet[] | null = null;
    try { const raw = globalThis.localStorage?.getItem(STORE); if (raw) init = importActionSets(raw); } catch { init = null; }
    s = signal<ActionSet[]>(init?.length ? init : [builtinActions()]);
    ed.shared.actionSets = s;
  }
  return s;
}
function save(ed: Editor, sets: ActionSet[]): void {
  actionSets(ed).set(sets);
  try { globalThis.localStorage?.setItem(STORE, exportActionSets(sets)); } catch { /* private mode */ }
}
/** Change the sets immutably enough for the panel to redraw. */
export function editSets(ed: Editor, fn: (sets: ActionSet[]) => void): void {
  const sets = structuredCloneSets(untrack(actionSets(ed)));
  fn(sets);
  save(ed, sets);
}
const structuredCloneSets = (s: ActionSet[]): ActionSet[] => s.map((x) => ({ ...x, actions: x.actions.map((a) => ({ ...a, steps: a.steps.map((st) => ({ ...st })) })) }));

/** Editor commands that do not belong in an action (view, windows, files, history moves). */
const NOT_RECORDED = /^(view\.|window\.|file\.|edit\.(undo|redo|stepBackward|stepForward)|help\.|workspace\.)/;

/** An editor command as a core command (so recorded steps play back through the core). */
export function bridgeCommand(ed: Editor, id: string): void {
  if (getCommand(id)) return;
  const c = ed.commands.get(id);
  if (!c) return;
  registerCommand({ id, label: c.label, run: (_doc, args) => { ed.run(id, ...((args.args as unknown[] | undefined) ?? [])); } });
}

/** Start recording into an action: core commands record themselves; editor commands are recorded from the command event. */
export function record(ed: Editor, setId: string, actionId: string): () => void {
  const a = untrack(actionSets(ed)).find((s) => s.id === setId)?.actions.find((x) => x.id === actionId);
  if (!a) return () => {};
  startRecording(a);
  /** Copy what was recorded (into `a`, the recorder's action) to the sets the panel shows. */
  const sync = (): void => editSets(ed, (all) => { const x = all.find((s) => s.id === setId)?.actions.find((y) => y.id === actionId); if (x) x.steps = a.steps.map((st) => ({ ...st })); });
  const off = ed.on("command", (d) => {
    const { id, args } = d as { id: string; args: unknown[] };
    if (NOT_RECORDED.test(id)) return;
    // the event comes before the command runs: when the command recorded itself (a core command) nothing is added
    const n = a.steps.length;
    queueMicrotask(() => {
      if (a.steps.length === n) { bridgeCommand(ed, id); a.steps.push(commandStep(id, args.length ? { args: [...args] } : {})); }
      sync();
    });
  });
  ed.shared.stopRecording = (): void => { off(); stopRecording(); delete ed.shared.stopRecording; sync(); };
  return ed.shared.stopRecording as () => void;
}

/** Play an action on the active document (each step one undo step). Resolves to whether it finished. */
export async function playOn(ed: Editor, a: Action, from = 0): Promise<boolean> {
  const doc = ed.doc;
  if (!doc) return false;
  for (const s of a.steps) if (s.kind === "command") bridgeCommand(ed, s.command);
  try {
    const r = await playAction(doc, a, {
      from, ctx: ed.toolContext() ?? {},
      stop: (message) => { ed.announce(message); return Promise.resolve(false); },
    });
    ed.announce(r.completed ? t`${a.name} played` : t`${a.name} stopped${r.message ? `: ${r.message}` : ""}`);
    return r.completed;
  } catch (err) {
    ed.announce(t`${a.name} failed: ${String((err as Error)?.message ?? err)}`);
    return false;
  }
}

export default function ActionsPanel(ed: Editor): Element {
  return forActive(ed, "m-pe-actions", t`Actions`, () => actionsOf(ed));
}

type Row = { key: string; depth: number; kind: "set"; set: ActionSet } | { key: string; depth: number; kind: "action"; set: ActionSet; action: Action } | { key: string; depth: number; kind: "step"; set: ActionSet; action: Action; step: ActionStep; index: number };

function actionsOf(ed: Editor): unknown {
  const sets = actionSets(ed);
  const open = signal<Set<string>>(new Set(untrack(sets).map((s) => s.id)));
  const chosen = signal<string | null>(null);
  const renaming = signal<string | null>(null);
  const recording = signal<string | null>(isRecording() ? "?" : null);
  const playing = signal(false);
  let list!: HTMLElement;

  const rows = (): Row[] => {
    const o = open(), out: Row[] = [];
    for (const set of sets()) {
      out.push({ key: set.id, depth: 0, kind: "set", set });
      if (!o.has(set.id)) continue;
      for (const action of set.actions) {
        out.push({ key: action.id, depth: 1, kind: "action", set, action });
        if (!o.has(action.id)) continue;
        action.steps.forEach((step, index) => out.push({ key: step.id, depth: 2, kind: "step", set, action, step, index }));
      }
    }
    return out;
  };
  const row = (k: string | null): Row | undefined => (k ? untrack(rows).find((r) => r.key === k) : undefined);
  /** The action the bar's play / record work on (the chosen action, or the action of the chosen step). */
  const target = (): { set: ActionSet; action: Action; from: number } | null => {
    const r = rows().find((x) => x.key === chosen());
    if (!r || r.kind === "set") return null;
    return { set: r.set, action: r.action, from: r.kind === "step" ? r.index : 0 };
  };
  const toggle = (id: string, on?: boolean): void => {
    const s = new Set(untrack(open));
    if (on ?? !s.has(id)) s.add(id); else s.delete(id);
    open.set(s);
  };
  const focusRow = (k: string | null): void => { if (k) queueMicrotask(() => (list?.querySelector(`[data-key="${k}"]`) as HTMLElement | null)?.focus?.()); };

  // ——— actions ———
  const playIt = (): void => {
    const tg = untrack(target);
    if (!tg || untrack(playing)) return;
    playing.set(true);
    void playOn(ed, tg.action, tg.from).finally(() => playing.set(false));
  };
  const recordIt = (): void => {
    const tg = untrack(target);
    if (!tg) return;
    toggle(tg.action.id, true);
    record(ed, tg.set.id, tg.action.id);
    recording.set(tg.action.id);
    ed.announce(t`Recording ${tg.action.name}`);
  };
  const stopIt = (): void => {
    (ed.shared.stopRecording as (() => void) | undefined)?.();
    if (isRecording()) stopRecording();
    if (untrack(recording)) ed.announce(t`Recording stopped`);
    recording.set(null);
  };
  onCleanup(() => { if (untrack(recording)) stopIt(); });
  const newSet = (): void => {
    const s = newActionSet(t`Set ${untrack(sets).length + 1}`);
    editSets(ed, (all) => all.push(s));
    toggle(s.id, true); chosen.set(s.id); ed.announce(t`${s.name} added`); focusRow(s.id);
  };
  const newAct = (): void => {
    const r = row(untrack(chosen));
    let setId = r?.set.id ?? untrack(sets)[0]?.id;
    if (!setId) { const s = newActionSet(t`Set 1`); editSets(ed, (all) => all.push(s)); setId = s.id; }
    const a = newAction(t`Action ${(untrack(sets).find((s) => s.id === setId)?.actions.length ?? 0) + 1}`);
    editSets(ed, (all) => all.find((s) => s.id === setId)?.actions.push(a));
    toggle(setId, true); chosen.set(a.id);
    ed.announce(t`${a.name} added`);
    recordIt();
  };
  const remove = (): void => {
    const r = row(untrack(chosen));
    if (!r) return;
    if (untrack(recording) && (r.kind === "set" || r.key === untrack(recording) || (r.kind === "step" && r.action.id === untrack(recording)))) stopIt();
    editSets(ed, (all) => {
      const s = all.find((x) => x.id === r.set.id);
      if (!s) return;
      if (r.kind === "set") all.splice(all.indexOf(s), 1);
      else if (r.kind === "action") s.actions = s.actions.filter((a) => a.id !== r.action.id);
      else { const a = s.actions.find((x) => x.id === r.action.id); if (a) a.steps = a.steps.filter((x) => x.id !== r.step.id); }
    });
    chosen.set(null);
    ed.announce(t`${r.kind === "set" ? r.set.name : r.kind === "action" ? r.action.name : t(stepLabel(r.step))} deleted`);
  };
  const setStep = (r: Row & { kind: "step" }, patch: Partial<{ enabled: boolean; modal: boolean }>): void => {
    editSets(ed, (all) => { const a = all.find((x) => x.id === r.set.id)?.actions.find((x) => x.id === r.action.id); if (a) a.steps = a.steps.map((s) => (s.id === r.step.id ? ({ ...s, ...patch } as ActionStep) : s)); });
  };
  const setAll = (r: Row & { kind: "action" }, on: boolean): void => {
    editSets(ed, (all) => { const a = all.find((x) => x.id === r.set.id)?.actions.find((x) => x.id === r.action.id); if (a) a.steps = a.steps.map((s) => ({ ...s, enabled: on })); });
  };
  const commitRename = (k: string, v: string): void => {
    renaming.set(null);
    const n = v.trim();
    if (!n) return;
    editSets(ed, (all) => { for (const s of all) { if (s.id === k) s.name = n; for (const a of s.actions) if (a.id === k) a.name = n; } });
    ed.announce(t`Renamed to ${n}`);
    focusRow(k);
  };
  const exportIt = (): void => {
    const r = row(untrack(chosen));
    const chosenSets = r ? untrack(sets).filter((s) => s.id === r.set.id) : untrack(sets);
    const json = exportActionSets(chosenSets);
    const url = globalThis.URL?.createObjectURL?.(new Blob([json], { type: "application/json" }));
    if (!url || !globalThis.document) return;
    const a = globalThis.document.createElement("a");
    a.href = url; a.download = `${chosenSets.length === 1 ? chosenSets[0]!.name : "actions"}.json`; a.rel = "noopener";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    ed.announce(t`Actions exported`);
  };
  /** Add sets from a .json text (ids renewed); returns how many. */
  const importText = (json: string): number => {
    try { const got = importActionSets(json); editSets(ed, (all) => all.push(...got)); for (const s of got) toggle(s.id, true); ed.announce(t`${got.length} action sets imported`); return got.length; }
    catch (err) { ed.announce(t`Not an actions file: ${String((err as Error)?.message ?? err)}`); return 0; }
  };
  ed.shared.importActions = importText;
  const importIt = (): void => {
    const d = globalThis.document;
    if (!d) return;
    // a detached file input opens the picker: nothing is added to the page
    const input = h("input", { type: "file", accept: ".json,application/json", hidden: true, onChange: () => { const f = input.files?.[0]; if (f) void f.text().then(importText); } }) as HTMLInputElement;
    input.click();
  };

  // ——— rows ———
  const rowEl = (x: () => Row): Element => {
    const r = untrack(x);
    /** The row as it is now (the sets are replaced on every edit; the key stays). */
    const R = (): Row => x();
    const name = (): string => { const c = R(); return c.kind === "set" ? c.set.name : c.kind === "action" ? c.action.name : t(stepLabel(c.step)); };
    const stepOf = (): ActionStep | null => { const c = R(); return c.kind === "step" ? c.step : null; };
    const stepsOf = (): ActionStep[] => { const c = R(); return c.kind === "action" ? c.action.steps : []; };
    const isOpen = (): boolean => open().has(r.key);
    const check = r.kind === "step"
      ? h(Checkbox, { class: "m-pe-acheck", "aria-label": t`Include ${name()}`, tabIndex: -1, get value() { return !!stepOf()?.enabled; }, setValue: (v: boolean) => { setStep(r, { enabled: v }); ed.announce(v ? t`${name()} on` : t`${name()} off`); } })
      : r.kind === "action"
        ? h(Checkbox, { class: "m-pe-acheck", "aria-label": t`Include all steps of ${name()}`, tabIndex: -1, get value() { return stepsOf().every((s) => s.enabled); }, get indeterminate() { const st = stepsOf(); return st.some((s) => s.enabled) && !st.every((s) => s.enabled); }, setValue: (v: boolean) => setAll(r, v) })
        : h("span", { class: "m-pe-acheck" });
    const dialogStep = r.kind === "step" && r.step.kind === "command" && !!getCommand(r.step.command)?.dialog;
    return h("div", {
      class: () => cx("m-pe-lrow m-pe-arow", `is-${r.kind}`, chosen() === r.key && "is-selected is-active", recording() === r.key && "is-recording", r.kind === "step" && !stepOf()?.enabled && "is-hidden"),
      role: "treeitem", "data-key": r.key, "aria-level": String(r.depth + 1), tabindex: () => (chosen() === r.key || (!chosen() && rows()[0]?.key === r.key) ? "0" : "-1"),
      "aria-selected": () => String(chosen() === r.key), "aria-expanded": r.kind === "step" ? null : () => String(isOpen()),
      "aria-label": () => `${name()}${recording() === r.key ? `, ${t`recording`}` : ""}`,
      onClick: (ev: MouseEvent) => { if (!(ev.target as Element).closest?.("input, button")) chosen.set(r.key); },
      onDblClick: () => { if (r.kind !== "step") renaming.set(r.key); },
    },
      check,
      r.kind === "step" ? h("span", { class: "m-pe-amodal" }, dialogStep ? h(IconButton, {
        icon: AICONS.more, size: "sm", variant: "ghost", tabindex: "-1", label: t`Show the dialog`, pressed: () => { const st = stepOf(); return st?.kind === "command" && !!st.modal; },
        onClick: (ev: MouseEvent) => { ev.stopPropagation(); const st = stepOf(); setStep(r, { modal: !(st?.kind === "command" && st.modal) }); },
      }) : null) : h("span", { class: "m-pe-amodal" }),
      h("span", { class: "m-pe-lindent m-pe-adepth", "data-depth": String(r.depth) }),
      r.kind === "step" ? h("span", { class: "m-pe-lchev-space" }) : h(IconButton, {
        icon: h(Chevron, { size: "sm", open: isOpen, motion: () => (moving(ed) ? "smooth" : false) }), size: "sm", variant: "ghost", class: "m-pe-lchev", tabindex: "-1",
        label: () => (isOpen() ? t`Collapse ${name()}` : t`Expand ${name()}`), onClick: (ev: MouseEvent) => { ev.stopPropagation(); toggle(r.key); },
      }),
      () => (renaming() === r.key
        ? untrack(() => h(TextInput, {
          size: "sm", class: "m-pe-lrename", "aria-label": t`Name`, value: name(),
          ref: (el: HTMLInputElement) => queueMicrotask(() => { el.focus?.(); el.select?.(); }),
          onKeyDown: (ev: KeyboardEvent) => { ev.stopPropagation(); if (ev.key === "Enter") commitRename(r.key, (ev.target as HTMLInputElement).value); else if (ev.key === "Escape") renaming.set(null); },
          onBlur: (ev: FocusEvent) => { if (untrack(renaming) === r.key) commitRename(r.key, (ev.target as HTMLInputElement).value); },
        }))
        : h("span", { class: "m-pe-lname" }, name)),
      r.kind === "action" && r.action.key ? h("span", { class: "m-pe-chkey" }, r.action.key) : null,
    );
  };

  const keydown = (ev: KeyboardEvent): void => {
    if ((ev.target as Element).closest?.("input:not([type=checkbox])")) return;
    const items = [...list.querySelectorAll<HTMLElement>("[role=treeitem]")];
    const to = roving(ev, items);
    if (to) { chosen.set(to.dataset.key ?? null); ev.stopPropagation(); return; }
    const r = row(untrack(chosen));
    if (!r) return;
    if (ev.key === "ArrowRight" && r.kind !== "step") toggle(r.key, true);
    else if (ev.key === "ArrowLeft" && r.kind !== "step") toggle(r.key, false);
    else if (ev.key === "Enter") playIt();
    else if (ev.key === "F2" && r.kind !== "step") renaming.set(r.key);
    else if (ev.key === " " && r.kind === "step") setStep(r, { enabled: !r.step.enabled });
    else if (ev.key === "Delete" || ev.key === "Backspace") remove();
    else return;
    ev.preventDefault(); ev.stopPropagation();
  };

  list = h("div", { class: "m-pe-ltree m-pe-alist", role: "tree", "aria-label": t`Actions`, onKeyDown: keydown },
    h(For, { each: rows, key: "key", children: rowEl }),
  ) as HTMLElement;

  const menu = (): MenuItem[] => [
    { label: t`New Action…`, onSelect: newAct },
    { label: t`New Set…`, onSelect: newSet }, "-",
    { label: t`Import Actions…`, onSelect: importIt },
    { label: t`Export Actions…`, onSelect: exportIt }, "-",
    { label: t`Reset Actions`, onSelect: () => { save(ed, [builtinActions()]); ed.announce(t`Actions reset`); } },
  ];

  return [
    h("div", { class: "m-pe-lscroll" }, list),
    h("div", { class: "m-pe-pbar", role: "toolbar", "aria-label": t`Action controls` },
      h(IconButton, { icon: AICONS.stop, size: "sm", variant: "ghost", label: t`Stop recording`, onClick: stopIt, disabled: () => !recording() }),
      h(IconButton, { icon: AICONS.record, size: "sm", variant: "ghost", class: () => cx("m-pe-arec", recording() && "is-on"), label: t`Begin recording`, pressed: () => !!recording(), onClick: recordIt, disabled: () => !!recording() || !target() }),
      h(IconButton, { icon: AICONS.play, size: "sm", variant: "ghost", label: t`Play selection`, onClick: playIt, disabled: () => playing() || !!recording() || !target() }),
      h(IconButton, { icon: AICONS.folder, size: "sm", variant: "ghost", label: t`Create new set`, onClick: newSet }),
      h(IconButton, { icon: ICONS.newLayer, size: "sm", variant: "ghost", label: t`Create new action`, onClick: newAct }),
      h(IconButton, { icon: ICONS.trash, size: "sm", variant: "ghost", label: t`Delete`, onClick: remove, disabled: () => !chosen() }),
      h(Menu, { icon: AICONS.more, size: "sm", variant: "ghost", label: t`Actions menu`, items: menu, placement: "top-end" }),
    ),
  ];
}
