// EffectChain (march/studio): an ordered list of audio effects (march/afx) or video filters (march/vfx) as rows: drag a
// row by its grip (or move it with the arrows) to reorder, switch an effect off (bypass), set its dry / wet, open its
// panel (EffectPanel), add from a picker grouped by family, keep presets (built-in, saved on this device, copied as JSON
// to share) and compare two versions (A / B). The value is the chain itself: plain JSON, ready for effectChain() or
// videoFx(). Every text, part and motion is replaceable or can be turned off.
//   <EffectChain kind="audio" bind:value={$fx} chain={running} />
//
// Semantic pseudocode (map vocabulary):
//   READ prop value, kind, types, chain, presets, storageKey, ab, add, mix, bypass, meters, panel, open, labels, motion, class
//   WRITE value
//   LOCK IF readonly|disabled
//   STATE open row, A / B snapshots and side, saved presets
//   DERIVE rows (value), offered types (types or every registered one of the kind), groups
//   COMPOSE RowTools (drag, up, down, remove), Toggle (bypass), Slider (mix), EffectPanel, Menu (add, presets), Segmented (A/B), Button, CopyButton
//   ON key Enter|Space (row title) → open / close its panel
//   ANIMATE row in / out, panel open (play), meter (CSS var on the engine clock)
//   RESPECT reduced-motion / motion off (still)
//   STORE local (saved presets)
//   COPY clipboard (preset JSON)
//   TIMER frame (meters: onFrame, read phase, essential)
//   EMIT change, open, ab
//   TRANSLATE text
import "./effect-chain.css";
import { signal, computed, untrack, onCleanup, effect } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, uid, clamp, load, save, type ClassProp, type Handler } from "../../../core/util.ts";
import { model, live, type ControlProps } from "../../../forms/util.ts";
import { locked } from "../../../ui/behave.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play } from "../../../motion/play.ts";
import { onFrame } from "../../../motion/engine/clock.ts";
import { whenVisible } from "../../../ui/observe.ts";
import { RowTools } from "../../forms/row-tools/index.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { Slider } from "../../forms/slider/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { Menu, type MenuItem } from "../../actions/menu/index.ts";
import { Button } from "../../actions/button/index.ts";
import { CopyButton } from "../../actions/copy-button/index.ts";
import { EffectPanel } from "../effect-panel/index.ts";
import { fxDef, fxTypes, humanize, type FxKind, type FxStep } from "../effect-panel/defs.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A named chain, the shape of march/afx/presets (VOICE_PRESETS, MASTERING_PRESETS can be passed as they are). @tr Adlandırılmış bir zincir, march/afx/presets biçiminde (VOICE_PRESETS, MASTERING_PRESETS olduğu gibi verilebilir). */
export interface FxPreset { id?: string | undefined; label: string; desc?: string | undefined; chain: readonly FxStep[] }

export interface EffectChainProps extends ControlProps<FxStep[]> {
  /** "audio" (march/afx effects, default) or "video" (march/vfx filters). @tr "audio" (march/afx efektleri, varsayılan) ya da "video" (march/vfx süzgeçleri). */
  kind?: FxKind | undefined;
  /** Types offered by the add picker (default: every registered one of the kind). @tr Ekleme seçicisinin sunduğu türler (varsayılan: o türün kayıtlı hepsi). */
  types?: readonly string[] | undefined;
  /** The running audio chain (effectChain()): its gain reduction draws a meter on dynamics rows. @tr Çalışan ses zinciri (effectChain()): kazanç azaltması dinamik satırlarında bir ölçer çizer. */
  chain?: { reduction(id: string): number } | null | undefined;
  /** Ready-made presets in the presets menu. @tr Hazır ayarlar menüsündeki hazır zincirler. */
  presets?: readonly FxPreset[] | undefined;
  /** Saves your own presets on this device under this key; without it the menu cannot save. @tr Kendi hazır ayarlarınızı bu cihazda bu anahtarla saklar; verilmezse menü kaydedemez. */
  storageKey?: string | undefined;
  /** A / B: keep two versions and switch between them (default true). @tr A / B: iki sürüm tutup aralarında geçiş (varsayılan true). */
  ab?: boolean | undefined;
  /** The add picker (default true). @tr Ekleme seçicisi (varsayılan true). */
  add?: boolean | undefined;
  /** The dry / wet slider of each row (default true). @tr Her satırın kuru / ıslak kaydırıcısı (varsayılan true). */
  mix?: boolean | undefined;
  /** The bypass switch of each row (default true). @tr Her satırın devre dışı anahtarı (varsayılan true). */
  bypass?: boolean | undefined;
  /** Gain-reduction meters on audio dynamics rows (default true; needs `chain`). @tr Ses dinamik satırlarında kazanç azaltma ölçerleri (varsayılan true; `chain` gerekir). */
  meters?: boolean | undefined;
  /** The panel under an opened row (default true). @tr Açılan satırın altındaki panel (varsayılan true). */
  panel?: boolean | undefined;
  /** Id of the row open at first (default the first one). @tr İlk açık satırın kimliği (varsayılan ilki). */
  open?: string | null | undefined;
  /** Called when a row opens or closes (its id or null). @tr Bir satır açılınca ya da kapanınca çağrılır (kimliği ya da null). */
  onOpen?: Handler<[id: string | null]> | undefined;
  /** Called when the A / B side changes. @tr A / B tarafı değişince çağrılır. */
  onAb?: Handler<[side: "a" | "b"]> | undefined;
  /** Motion: rows rising in, panels opening, meters; `false` turns it off (reduced motion does too). @tr Hareket: satırların gelişi, panellerin açılışı, ölçerler; `false` kapatır (azaltılmış hareket de). */
  motion?: boolean | undefined;
  /** Own texts: `title`, `add`, `empty`, `presets`, `save`, `saved`, `copy`, `copied`, `bypass`, `mix`, `a`, `b`, `copyAb`, `effect(type)`. @tr Kendi metinleriniz: `title`, `add`, `empty`, `presets`, `save`, `saved`, `copy`, `copied`, `bypass`, `mix`, `a`, `b`, `copyAb`, `effect(type)`. */
  labels?: {
    title?: string | undefined; add?: string | undefined; empty?: string | undefined; presets?: string | undefined; save?: string | undefined;
    saved?: string | undefined; copy?: string | undefined; copied?: string | undefined; bypass?: string | undefined; mix?: string | undefined;
    a?: string | undefined; b?: string | undefined; copyAb?: string | undefined; effect?: ((type: string) => string | undefined) | undefined;
  } | undefined;
  /** Extra classes on the root element. @tr Kök öğeye eklenen ek sınıflar. */
  class?: ClassProp;
}

const GROUP_ORDER = ["eq", "dynamics", "space", "modulation", "pitch", "character", "speech", "repair", "mastering", "voice", "music", "access", "utility",
  "color", "look", "time", "composite", "transition", "retro", "cinematic", "weather", "artistic", "depth", "generative", "visualizer", "camera", "analysis", "custom"];

const readSaved = (key: string | undefined): FxPreset[] => {
  const v = key ? load<unknown>(key, []) : [];
  return Array.isArray(v) ? (v as FxPreset[]).filter((p) => p && typeof p.label === "string" && Array.isArray(p.chain)) : [];
};

/** An ordered effect chain editor: `<EffectChain kind="video" bind:value={$filters} />`. */
export function EffectChain(props: EffectChainProps): unknown {
  const [get, set] = model<FxStep[]>(props, []);
  const kind = (): FxKind => props.kind ?? "audio";
  const L = (): NonNullable<EffectChainProps["labels"]> => props.labels ?? {};
  const ro = (): boolean => locked(props);
  const nameOf = (type: string): string => L().effect?.(type) ?? (fxDef(kind(), type) ? t(fxDef(kind(), type)!.label) : t(humanize(type)));
  const moving = (): boolean => props.motion !== false && !still();
  const base = uid("m-fxc");

  // every step gets a stable id (rows, panels and the running chain follow it)
  const withIds = (list: readonly FxStep[]): FxStep[] => list.map((s, i) => (s.id ? s : { ...s, id: `${s.type}-${i}-${Math.random().toString(36).slice(2, 6)}` }));
  // the first row opens once the steps have their ids (unless `open` says otherwise)
  let first = untrack(() => props.open === undefined);
  const open = signal<string | null>(untrack(() => props.open ?? null));
  effect(() => {
    const l = get();
    if (l.some((s) => !s.id)) { untrack(() => set(withIds(l))); return; }
    if (first && l[0]?.id) { first = false; const id = l[0].id; untrack(() => open.set(id)); }
  });
  const ids = computed(() => get().map((s) => s.id ?? ""), { equals: (a, b) => !!a && a.join() === b.join() });

  const toggleOpen = (id: string): void => { const next = open.peek() === id ? null : id; open.set(next); props.onOpen?.(next); };
  const update = (id: string, fn: (s: FxStep) => FxStep): void => { if (!ro()) set(untrack(get).map((s) => (s.id === id ? fn(s) : s))); };
  const move = (from: number, to: number): void => {
    if (ro()) return;
    const l = [...untrack(get)]; const [x] = l.splice(from, 1); if (!x) return; l.splice(clamp(to, 0, l.length), 0, x); set(l);
  };
  const remove = (id: string): void => {
    if (ro()) return;
    const el = rowEls.get(id);
    const done = (): void => { set(untrack(get).filter((s) => s.id !== id)); if (open.peek() === id) open.set(null); };
    if (el && moving()) void play(el, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateX(12px) scale(0.98)" }], { duration: 180, easing: "in" }).finished.then(done);
    else done();
  };
  const addStep = (type: string): void => {
    if (ro()) return;
    const d = fxDef(kind(), type);
    const step: FxStep = { type, params: { ...(d?.defaults ?? {}) }, id: `${type}-${uid("s").slice(-5)}` };
    set([...untrack(get), step]);
    open.set(step.id!); props.onOpen?.(step.id!);
  };

  // ---- A / B -------------------------------------------------------------------------------------------------
  const side = signal<"a" | "b">("a");
  const other = signal<FxStep[] | null>(null);
  const switchAb = (s: "a" | "b"): void => {
    if (s === side.peek()) return;
    const cur = untrack(get), keep = other.peek() ?? cur.map((x) => ({ ...x, params: { ...x.params } }));
    other.set(cur); side.set(s); set(keep); props.onAb?.(s);
  };
  const copyAcross = (): void => { other.set(untrack(get).map((x) => ({ ...x, params: { ...x.params } }))); };

  // ---- presets ------------------------------------------------------------------------------------------------
  const saved = signal<FxPreset[]>(readSaved(props.storageKey));
  const savePreset = (): void => {
    if (!props.storageKey) return;
    const list = [...saved.peek(), { label: t`My preset ${saved.peek().length + 1}`, chain: untrack(get) }];
    saved.set(list);
    save(props.storageKey, list);
  };
  const applyPreset = (p: FxPreset): void => { if (!ro()) set(withIds(p.chain.map((s) => ({ ...s, params: { ...s.params }, id: undefined })))); };
  const presetItems = (): MenuItem[] => {
    const items: MenuItem[] = [];
    for (const p of props.presets ?? []) items.push({ label: t(p.label), sub: p.desc ? t(p.desc) : p.chain.map((s) => nameOf(s.type)).join(" → "), onSelect: () => applyPreset(p) });
    if (saved().length) { if (items.length) items.push("-"); for (const p of saved()) items.push({ label: p.label, sub: p.chain.map((s) => nameOf(s.type)).join(" → "), onSelect: () => applyPreset(p) }); }
    if (props.storageKey) { if (items.length) items.push("-"); items.push({ label: L().save ?? t`Save as preset`, onSelect: savePreset, disabled: () => !get().length }); }
    return items;
  };

  // ---- add picker: grouped by family, a description under each -------------------------------------------------
  const addItems = (): MenuItem[] => {
    const types = props.types ?? fxTypes(kind());
    const groups = new Map<string, string[]>();
    for (const ty of types) { const g = fxDef(kind(), ty)?.group ?? "other"; (groups.get(g) ?? groups.set(g, []).get(g)!).push(ty); }
    const items: MenuItem[] = [];
    for (const g of [...groups.keys()].sort((a, b) => (GROUP_ORDER.indexOf(a) + 1 || 99) - (GROUP_ORDER.indexOf(b) + 1 || 99))) {
      if (items.length) items.push("-");
      for (const ty of groups.get(g)!) { const d = fxDef(kind(), ty); items.push({ label: nameOf(ty), sub: d?.desc ? t(d.desc) : t(humanize(g)), onSelect: () => addStep(ty) }); }
    }
    return items;
  };

  // ---- meters (audio dynamics): gain reduction as a CSS variable, read on the engine clock -------------------------
  const rowEls = new Map<string, HTMLElement>();
  let stopMeters: (() => void) | null = null;
  const meterOn = (): boolean => props.meters !== false && kind() === "audio" && !!props.chain;
  const startMeters = (): void => {
    if (stopMeters || !meterOn()) return;
    stopMeters = onFrame(() => {
      const c = props.chain;
      if (!c) return;
      for (const [id, el] of rowEls) {
        const db = Math.max(0, -c.reduction(id));
        el.style.setProperty("--m-fxc-gr", String(Math.min(1, db / 24)));
      }
    }, { phase: "write", essential: true });
  };
  onCleanup(() => stopMeters?.());

  // ---- rows ---------------------------------------------------------------------------------------------------------
  const row = (id: () => string, index: () => number): Element => {
    const step = (): FxStep | undefined => get().find((s) => s.id === id());
    const def = (): ReturnType<typeof fxDef> => fxDef(kind(), step()?.type ?? "");
    const isOpen = (): boolean => props.panel !== false && open() === id();
    const on = (): boolean => step()?.on !== false;
    const panelId = `${base}-${id()}`;
    let panelEl: HTMLElement | undefined;
    const title = h(Button, {
      variant: "ghost", class: "m-fxc-title", "aria-expanded": () => String(isOpen()), "aria-controls": panelId,
      onClick: () => toggleOpen(id()),
      children: [h("span", { class: "m-fxc-chevron", "aria-hidden": "true" }), h("span", { class: "m-fxc-name" }, () => nameOf(step()?.type ?? "")),
        h("span", { class: "m-fxc-group" }, () => t(humanize(def()?.group ?? "")))],
    });
    const el = h("li", {
      class: () => cx("m-fxc-row", !on() && "is-bypassed", isOpen() && "is-open", def()?.flashes && "is-flashing"), "data-m-row": "", "data-id": id,
    },
    h("div", { class: "m-fxc-head" },
      h(RowTools, { actions: "drag up down remove", index, count: () => get().length, size: "sm", onReorder: move, onUp: () => move(index(), index() - 1), onDown: () => move(index(), index() + 1), onRemove: () => remove(id()), disabled: ro }),
      title,
      () => (meterOn() && def()?.group === "dynamics" ? h("span", { class: "m-fxc-meter", role: "img", "aria-label": t`Gain reduction` }, h("span", { class: "m-fxc-meter-fill" })) : null),
      () => (props.mix !== false ? h("span", { class: "m-fxc-mix", title: L().mix ?? t`Dry / wet` },
        h(Slider, { min: 0, max: 1, step: 0.01, value: live(() => step()?.mix ?? 1), onChange: (v: number) => update(id(), (s) => ({ ...s, mix: v })), showValue: false, track: true, disabled: live(() => ro() || !on()), "aria-label": live(() => `${L().mix ?? t`Dry / wet`}: ${nameOf(step()?.type ?? "")}`), valueText: (v: number) => `${Math.round(v * 100)}%` })) : null),
      () => (props.bypass !== false ? h(Toggle, { value: live(on), onChange: (v: boolean | null) => update(id(), (s) => ({ ...s, on: !!v })), disabled: live(ro), "aria-label": live(() => `${L().bypass ?? t`On`}: ${nameOf(step()?.type ?? "")}`) }) : null)),
    () => {
      if (!isOpen()) return null;
      panelEl = h("div", { class: "m-fxc-panel", id: panelId, role: "region", "aria-label": () => nameOf(step()?.type ?? "") },
        h(EffectPanel, { kind: kind(), value: live(() => step() ?? { type: "", params: {} }), onChange: (v: FxStep) => update(id(), () => v), disabled: live(ro), motion: props.motion })) as HTMLElement;
      if (moving()) queueMicrotask(() => { if (panelEl) void play(panelEl, [{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "out" }); });
      return panelEl;
    }) as HTMLElement;
    rowEls.set(id(), el);
    onCleanup(() => rowEls.delete(id()));
    if (moving()) queueMicrotask(() => void play(el, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 240, easing: "out" }));
    return el;
  };

  const list = h("ol", { class: "m-fxc-list", "aria-label": () => L().title ?? (kind() === "audio" ? t`Effects` : t`Filters`) },
    h(For, { each: ids, children: (id: () => string, i: () => number) => row(id, i) }));
  const root = h("section", { class: () => cx("m-fx-chain", props.class), "data-kind": kind },
    h("header", { class: "m-fxc-bar" },
      h("strong", { class: "m-fxc-heading" }, () => L().title ?? (kind() === "audio" ? t`Effects` : t`Filters`)),
      h("span", { class: "m-fxc-count" }, () => String(get().length)),
      h("span", { class: "m-fxc-spacer" }),
      () => (props.ab !== false ? h("span", { class: "m-fxc-ab" },
        h(Segmented<"a" | "b">, { size: "sm", options: [{ value: "a", label: L().a ?? "A" }, { value: "b", label: L().b ?? "B" }], value: live(() => side()), onChange: (v: "a" | "b" | null) => { if (v) switchAb(v); }, "aria-label": t`Compare A / B` }),
        h(Button, { size: "sm", variant: "ghost", onClick: copyAcross, title: L().copyAb ?? t`Copy this side to the other` }, "⇄")) : null),
      () => ((props.presets?.length || props.storageKey) ? h(Menu, { label: L().presets ?? t`Presets`, size: "sm", variant: "ghost", items: presetItems }) : null),
      h(CopyButton, { text: () => JSON.stringify(get().map(({ id: _id, ...s }) => s)), label: L().copy ?? t`Copy JSON`, copiedLabel: L().copied ?? t`Copied`, iconOnly: true })),
    () => (get().length ? null : h("p", { class: "m-fxc-empty" }, L().empty ?? (kind() === "audio" ? t`No effects yet. Add one to hear it.` : t`No filters yet. Add one to see it.`))),
    list,
    () => (props.add !== false ? h("footer", { class: "m-fxc-foot" }, h(Menu, { label: L().add ?? (kind() === "audio" ? t`Add effect` : t`Add filter`), trigger: L().add ?? (kind() === "audio" ? t`Add effect` : t`Add filter`), variant: "secondary", disabled: ro, items: addItems })) : null)) as HTMLElement;
  whenVisible(root, (v) => { if (v) startMeters(); else { stopMeters?.(); stopMeters = null; } });
  return root;
}

export type { FxStep, FxKind };
