// ToolRail (march/photo): the editor's tool picker (crop, adjust, filters, brush…). Folder: src/components/photo/tool-rail/.
//   <ToolRail tools={[{ id: "crop", label: "Crop", icon: crop, shortcut: "c" }, …]} bind:value={$tool} />
// A toolbar of pressed / not pressed tools: one Tab stop, arrows / Home / End move (RTL mirrored), Enter / Space pick,
// each tool's shortcut picks it from anywhere on the page (not while typing). A pill glides to the active tool; names
// show under the icons, in tooltips, or fly out beside the rail on hover.
import "./tool-rail.css";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, val, on, isRtl, setStyle, type ClassProp, type Handler, type MaybeFn } from "../../../core/util.ts";
import { roving } from "../../../ui/focus.ts";
import { labelWithKey, matches } from "../../../ui/key-label.ts";
import { observeSize } from "../../../ui/observe.ts";
import { icon } from "../../../ui/util.ts";
import { model } from "../../../forms/util.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Tooltip } from "../../overlays/tooltip/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { slidingIndicator } from "../../../motion/engine/indicator.ts";
import { still } from "../../../motion/engine/parts.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One tool of the rail. */
export interface ToolRailItem {
  /** Stable id (the value). */
  id: string;
  /** Name: the accessible name, the tooltip and the text under the icon. */
  label: MaybeFn<string>;
  /** The icon (an icon, a name, a node or a short text). */
  icon?: IconProp;
  /** Key that picks it from anywhere ("c", "shift+b", "mod+k"); shown in the tooltip. */
  shortcut?: string | undefined;
  /** A count or a short mark on the corner (a dot of news, "AI"). */
  badge?: MaybeFn<number | string | null | undefined>;
  /** Cannot be picked. */
  disabled?: MaybeFn<boolean | undefined>;
}

export interface ToolRailProps {
  /** The tools: `{ id, label, icon, shortcut, badge, disabled }` (an array or an accessor). @tr Araçlar: `{ id, label, icon, shortcut, badge, disabled }` (dizi ya da erişimci). */
  tools: MaybeFn<readonly ToolRailItem[]>;
  /** The active tool's id (`bind:value`). @tr Etkin aracın id'si (`bind:value`). */
  value?: MaybeFn<string | null | undefined>;
  /** Writes the value back (set by `bind:value`). @tr Değeri geri yazar (`bind:value` bunu verir). */
  setValue?: ((id: string) => void) | undefined;
  /** Called with the picked tool's id. @tr Seçilen aracın id'siyle çağrılır. */
  onChange?: Handler<[id: string]> | undefined;
  /** "vertical" (default: the side of an editor) or "horizontal" (a phone's bottom bar). @tr "vertical" (varsayılan: düzenleyicinin yanı) ya da "horizontal" (telefonun alt çubuğu). */
  orientation?: MaybeFn<"vertical" | "horizontal" | undefined>;
  /** Tool names: "hide" (default: icons, names in tooltips), "show" (under each icon) or "hover" (they fly out beside the rail). @tr Araç adları: "hide" (varsayılan: ikonlar, adlar ipucunda), "show" (her ikonun altında) ya da "hover" (rayın yanında uçarak belirir). */
  labelMode?: MaybeFn<"show" | "hide" | "hover" | undefined>;
  /** Own texts: `rail` is the rail's accessible name (default "Tools"); `label` wins over it. @tr Kendi metinleriniz: `rail` rayın erişilebilir adı (varsayılan "Tools"); `label` ondan önce gelir. */
  labels?: { rail?: string | undefined } | undefined;
  /** "sm", "md" (default) or "lg". @tr "sm", "md" (varsayılan) ya da "lg". */
  size?: MaybeFn<"sm" | "md" | "lg" | undefined>;
  /** Accessible name of the rail (default "Tools"). @tr Rayın erişilebilir adı (varsayılan "Tools", çevrilir). */
  label?: MaybeFn<string | undefined>;
  /** The tools' shortcuts work from anywhere on the page (default true; never while typing). @tr Araç kısayolları sayfanın her yerinde çalışır (varsayılan true; yazarken asla). */
  shortcuts?: MaybeFn<boolean | undefined>;
  /** The pill that marks the active tool (default true). @tr Etkin aracı işaretleyen hap (varsayılan true). */
  indicator?: boolean | undefined;
  /** `false`: the pill jumps instead of gliding and names appear without motion (reduced motion does the same). @tr `false`: hap kaymak yerine atlar, adlar hareketsiz belirir (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | undefined>;
  /** Extra classes on the rail. @tr Raya eklenen ek sınıflar. */
  class?: ClassProp;
}

const TYPING = "input, textarea, select, [contenteditable=''], [contenteditable='true']";

/** `<ToolRail tools={TOOLS} bind:value={$tool} />` */
export function ToolRail(props: ToolRailProps): Element {
  const [get, set] = model<string | null>(props, null);
  const list = computed(() => val(props.tools) ?? []);
  const horizontal = (): boolean => val(props.orientation) === "horizontal";
  const mode = (): "show" | "hide" | "hover" => val(props.labelMode) ?? "hide";
  const off = (it: ToolRailItem): boolean => !!val(it.disabled);
  const current = (): string | null => { const v = get(); return v != null && list().some((x) => x.id === v) ? v : null; };
  // the Tab stop: the focused tool, else the active one, else the first that can be picked
  const focusId = signal<string | null>(null);
  const stop = computed(() => { const l = list(), f = focusId(), c = current(); return (f && l.some((x) => x.id === f) ? f : c) ?? l.find((x) => !off(x))?.id ?? null; });

  const choose = (it: ToolRailItem | undefined): void => {
    if (!it || off(it)) return;
    focusId.set(it.id);
    if (untrack(current) !== it.id) set(it.id);
  };
  let root!: HTMLElement;
  const buttons = (): HTMLElement[] => [...root.querySelectorAll<HTMLElement>("[data-tool]")].filter((b) => !(b as HTMLButtonElement).disabled);

  // LISTEN global keydown: a tool's shortcut picks it (not while typing, not when something else took the key)
  on<KeyboardEvent>(globalThis.document, "keydown", (e) => {
    if (val(props.shortcuts) === false || e.defaultPrevented || (e.target as Element | null)?.closest?.(TYPING)) return;
    const it = untrack(list).find((x) => x.shortcut && matches(e, x.shortcut));
    if (!it || off(it)) return;
    e.preventDefault();
    choose(it);
  });

  const tool = (it: ToolRailItem, i: number): unknown => {
    const name = (): string => labelWithKey(val(it.label), it.shortcut);
    const badge = (): unknown => { const b = val(it.badge); return b == null || b === "" || b === 0 ? null : h("span", { class: "m-rail-badge" }, h(Badge, typeof b === "number" ? { count: b, size: "xs", variant: "solid" } : { size: "xs", tone: "info", variant: "solid", children: b })); };
    const btn = h(IconButton, {
      class: "m-rail-btn", "data-tool": it.id, icon: it.icon, label: name, title: false,
      pressed: () => current() === it.id, disabled: () => off(it),
      tabindex: () => (stop() === it.id ? "0" : "-1"), "aria-keyshortcuts": it.shortcut ?? null,
      ref: (el: HTMLElement) => setStyle(el, { "--m-rail-i": String(i) }),
      onFocus: () => focusId.set(it.id), onClick: () => choose(it),
    }, h("span", { class: "m-rail-text" }, () => val(it.label)), badge);
    // SHOW tooltip while the names are hidden
    return h(Tooltip, { text: name, placement: (horizontal() ? "top" : "right-start") as never, disabled: () => mode() !== "hide", motion: still(props.motion) ? "none" : "scale", children: btn });
  };

  // ANIMATE: the pill glides to the active tool (slidingIndicator: WAAPI, motion off / reduced motion respected)
  const ind = props.indicator !== false ? h("span", { class: "m-rail-ind", "aria-hidden": "true" }) as HTMLElement : null;
  root = h("div", {
    class: () => cx("m-rail", horizontal() ? "m-rail-h" : "m-rail-v", `m-rail-${val(props.size) ?? "md"}`, `m-rail-labels-${mode()}`, !ind && "is-plain", still(props.motion) && "is-still", val(props.class)),
    role: "toolbar", "aria-orientation": () => (horizontal() ? "horizontal" : "vertical"), "aria-label": () => val(props.label) ?? props.labels?.rail ?? t`Tools`,
    // FOCUS roving: arrows along the rail (← → mirrored in RTL), Home / End
    onKeyDown: (e: KeyboardEvent) => {
      if (!(e.target as Element).closest?.("[data-tool]")) return;
      const to = roving(e, buttons(), { horizontal: horizontal(), rtl: isRtl(root) });
      if (to) focusId.set(to.getAttribute("data-tool"));
    },
  }, ind, () => list().map((it, i) => untrack(() => tool(it, i)))) as HTMLElement;

  if (ind) {
    const slide = slidingIndicator(ind, root, { axis: () => (horizontal() ? "x" : "y"), sizeVar: "--m-rail-size", duration: 300, easing: "easeOutBack", motion: () => val(props.motion) });
    const place = (instant: boolean): void => { const id = untrack(current); slide.moveTo(id ? [...root.querySelectorAll<HTMLElement>("[data-tool]")].find((b) => b.getAttribute("data-tool") === id) ?? null : null, instant); };
    let turned = untrack(horizontal);
    effect(() => {
      current(); list(); mode(); val(props.size);
      const h0 = horizontal();
      queueMicrotask(() => { if (h0 !== turned) { turned = h0; slide.reset(); } place(false); });
    });
    // OBSERVE size: a resized rail keeps the pill under its tool without a glide
    observeSize(root, () => place(true));
  }
  return root;
}
