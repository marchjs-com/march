// SceneTiles (march/home): one-press scenes ("Good morning", "Movie night", "Away") as tiles in a grid. A tile is a
// toggle button with its icon (IconTile) in the scene's colour, its name and a line (how many devices); pressing it runs
// onActivate (a promise: a Spinner on the tile until it settles, an error shakes it) and, once done, the tile fills with
// its colour from the press point. One scene at a time, or several with `multiple`. Arrow keys move between tiles.
//
// READ prop scenes, active (bind), multiple, columns, size, onActivate, labels, motion
// STATE active, busy tile, failed tile (local when not bound)
// COMPOSE IconTile (icon), Spinner (busy)
// ROLE group; ARIA pressed, busy; FOCUS roving (arrow keys)
// ANIMATE the fill spreads from the press point, a failure shakes (play)
// EMIT onActivate
// TRANSLATE every text
import "./scene-tiles.css";
import { signal, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { model } from "../../../forms/util.ts";
import { roving } from "../../../ui/focus.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { errorText } from "../../../ui/format.ts";
import type { IconProp } from "../../../icons/types.ts";
import { sparkles } from "../../../icons/glyphs/sparkles.ts";
import { IconTile } from "../../data/icon-tile/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One scene. @tr Bir sahne. */
export interface Scene { id: string; name: string; icon?: IconProp; color?: string | undefined; detail?: string | undefined; disabled?: boolean | undefined }

/** Own texts. @tr Kendi metinler. */
export interface SceneTilesLabels {
  label?: string | undefined;
  running?: ((name: string) => string) | undefined;
  failed?: ((name: string, error: string) => string) | undefined;
}

export interface SceneTilesProps {
  /** The scenes. @tr Sahneler. */
  scenes: MaybeFn<readonly Scene[]>;
  /** The active scene's id (with `multiple`: a list); `bind:active`. @tr Etkin sahnenin kimliği (`multiple` ile: liste); `bind:active`. */
  active?: MaybeFn<string | readonly string[] | null | undefined>;
  /** Writes the active scene back (`bind:active`). @tr Etkin sahneyi geri yazar (`bind:active`). */
  setActive?: ((v: string | string[] | null) => void) | undefined;
  /** Several scenes may be on at once; pressing an active one turns it off. @tr Aynı anda birden çok sahne açık olabilir; etkin olana basmak kapatır. */
  multiple?: MaybeFn<boolean | undefined>;
  /** Columns (default: as many as fit). @tr Sütunlar (varsayılan: sığdığı kadar). */
  columns?: MaybeFn<number | undefined>;
  /** "md" (default) or "sm". @tr "md" (varsayılan) ya da "sm". */
  size?: MaybeFn<"sm" | "md" | undefined>;
  /** Runs a scene (a promise: busy until it settles; a rejection leaves the state as it was). @tr Bir sahneyi çalıştırır (bir promise: bitene dek meşgul; reddedilirse durum değişmez). */
  onActivate?: ((scene: Scene, on: boolean) => unknown) | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: SceneTilesLabels | undefined;
  /** false / "none": tiles fill without spreading, no shake (reduced motion does the same). @tr false / "none": karolar yayılmadan dolar, sallanma yok (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const PALETTE = ["brand-orange", "brand-blue", "brand-purple", "brand-green", "brand-pink", "brand-gold"];

/** `<SceneTiles scenes={scenes} bind:active={$scene} onActivate={(s) => hub.run(s.id)} />` */
export function SceneTiles(props: SceneTilesProps): Element {
  const L = (): SceneTilesLabels => props.labels ?? {};
  const [active, setActive] = model<string | readonly string[] | null>(props, null, "active");
  const busy = signal<string | null>(null), failed = signal<{ id: string; text: string } | null>(null);
  const isOn = (id: string): boolean => { const a = active(); return Array.isArray(a) ? a.includes(id) : a === id; };
  const colorOf = (s: Scene, i: number): string => s.color ?? PALETTE[i % PALETTE.length]!;
  const tiles: HTMLElement[] = [];

  const press = async (s: Scene, el: HTMLElement, e: MouseEvent): Promise<void> => {
    if (untrack(busy) || s.disabled) return;
    const on = !(untrack(() => isOn(s.id)) && !!val(props.multiple));
    if (!val(props.multiple) && untrack(() => isOn(s.id))) return;
    busy.set(s.id); failed.set(null);
    try {
      await props.onActivate?.(s, on);
      const cur = untrack(active), list = Array.isArray(cur) ? cur : cur ? [cur] : [];
      if (val(props.multiple)) setActive(on ? [...list, s.id] : list.filter((x) => x !== s.id));
      else setActive(s.id);
      if (on && !still(props.motion)) {
        const r = el.getBoundingClientRect(), x = e.clientX ? e.clientX - r.left : r.width / 2, y = e.clientY ? e.clientY - r.top : r.height / 2;
        const wave = el.querySelector(".m-scene-wave");
        if (wave) play(wave, { transform: [`translate(${x - r.width / 2}px, ${y - r.height / 2}px) scale(0)`, "translate(0, 0) scale(1.5)"], opacity: [0.9, 1] }, { duration: 520, easing: "out" });
      }
    } catch (err) {
      failed.set({ id: s.id, text: errorText(err) });
      if (!still(props.motion)) play(el, { transform: ["translateX(0)", "translateX(-5px)", "translateX(5px)", "translateX(-2px)", "none"] }, { duration: 320 });
    } finally { busy.set(null); }
  };

  const tile = (row: () => { s: Scene; i: number }): Element => {
    const s = (): Scene => row().s;
    const el: HTMLElement = h("button", {
      type: "button", class: () => cx("m-scene", isOn(s().id) && "is-on", busy() === s().id && "is-busy", failed()?.id === s().id && "is-failed"),
      style: () => ({ "--m-scene-c": `var(--m-${colorOf(s(), row().i)})` }), "aria-pressed": () => String(isOn(s().id)), "aria-busy": () => (busy() === s().id ? "true" : null),
      disabled: () => !!s().disabled, tabindex: row().i === 0 ? 0 : -1,
      onClick: (e: MouseEvent) => void press(s(), el, e),
      onKeyDown: (e: KeyboardEvent) => { const to = roving(e, tiles.filter((x) => x.isConnected), { horizontal: true }); if (to) { for (const x of tiles) x.tabIndex = -1; to.tabIndex = 0; } },
    },
      h("span", { class: "m-scene-wave", "aria-hidden": "true" }),
      h(IconTile, { class: "m-scene-icon", size: () => (val(props.size) === "sm" ? "sm" : "md"), variant: () => (isOn(s().id) ? "solid" : "soft"), get tone() { return colorOf(s(), row().i) as never; }, icon: s().icon ?? sparkles }),
      h("span", { class: "m-scene-text" },
        h("span", { class: "m-scene-name" }, () => s().name),
        () => (failed()?.id === s().id ? h("span", { class: "m-scene-detail is-error" }, () => L().failed?.(s().name, failed()!.text) ?? failed()!.text)
          : s().detail ? h("span", { class: "m-scene-detail" }, () => s().detail) : null)),
      () => (busy() === s().id ? h(Spinner, { class: "m-scene-spin", size: "sm", label: L().running?.(s().name) ?? t`Running ${s().name}` }) : null)) as HTMLElement;
    tiles.push(el);
    return el;
  };
  return h("div", { class: () => cx("m-scenes", `is-${val(props.size) ?? "md"}`, val(props.class)), role: "group", "aria-label": () => L().label ?? t`Scenes`,
    style: () => (val(props.columns) ? { "--m-scenes-cols": String(val(props.columns)) } : {}) },
    h(For, { each: () => (val(props.scenes) ?? []).map((s, i) => ({ s, i, key: s.id })), key: "key", children: tile })) as Element;
}
