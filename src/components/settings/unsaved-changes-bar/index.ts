// UnsavedChangesBar (march/settings): the sticky bar "You have 3 unsaved changes" with Discard and Save. It slides up
// when the first change is made and away when there is none; Save runs your async hook (busy while it runs, its error in
// the bar, "Saved" for a moment after). While something is unsaved it is registered with the dirty-state manager, so
// closing the tab and leaving the page in the router ask first (march/managers/dirty); when a leave is refused the bar
// shakes or pulses to show where to save. Ctrl / ⌘ + S saves (march/managers/hotkey).
//
// Pseudocode (semantic-map vocabulary):
//   READ prop count|onSave|onDiscard|placement|hotkey|dirty|id|name|labels|icons|motion|attention
//   DERIVE open = count > 0 OR busy OR justSaved
//   REACT open → ANIMATE bar in / out (play; RESPECT reduced-motion / motion off via still())
//   COMPOSE Button Discard, Button Save (busy: Spinner inside Button), LiveStatus text (ARIA live polite)
//   ON press Save → EMIT onSave() → SHOW spinner; error → ROLE alert; done → "Saved" (TIMER delay later())
//   WIRE dirtyState().track(id, count > 0, name, save)   (beforeunload + router guard come from the manager)
//   LISTEN manager event dirty:stay / dirty:unload-warning → ANIMATE attention (shake | pulse)
//   SHOW shortcut mod+s → hotkeys.bind("mod+s", save, { inInputs })
import "./unsaved-changes-bar.css";
import { signal, computed, effect, untrack, batch } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, later, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { formatCount, errorText } from "../../../ui/format.ts";
import { labelWithKey, isMac } from "../../../ui/key-label.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { save as saveIcon } from "../../../icons/glyphs/save.ts";
import { check } from "../../../icons/glyphs/check.ts";
import { alertCircle } from "../../../icons/glyphs/alertCircle.ts";
import type { IconProp } from "../../../icons/types.ts";
import { dirtyState, type DirtyState } from "../../../managers/dirty/index.ts";
import { hotkeys } from "../../../managers/hotkey/index.ts";
import { onManager } from "../../../managers/manager.ts";
import { Button } from "../../actions/button/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Own texts. */
export interface UnsavedChangesBarLabels {
  /** The message (default "You have 3 unsaved changes" / "You have 1 unsaved change"). */
  message?: ((count: number) => string) | undefined;
  /** The save button (default "Save"). */
  save?: string | undefined;
  /** The discard button (default "Discard"). */
  discard?: string | undefined;
  /** While saving (default "Saving…"). */
  saving?: string | undefined;
  /** After a save (default "All changes saved"). */
  saved?: string | undefined;
  /** A failed save (default "Could not save: <reason>"). */
  error?: ((reason: string) => string) | undefined;
  /** The bar's accessible name and the dirty-state label (default "Unsaved changes"). */
  bar?: string | undefined;
}

/** How the bar comes and goes: "slide" (default), "fade", "none" / false, or your own `(el, shown) => playback`. */
export type UnsavedBarMotion = "slide" | "fade" | "none" | false | ((el: HTMLElement, shown: boolean) => Played | void);
/** How the bar draws the eye when a leave was refused: "shake" (default), "pulse", "none" / false, or `(el) => playback`. */
export type UnsavedBarAttention = "shake" | "pulse" | "none" | false | ((el: HTMLElement) => Played | void);

export interface UnsavedChangesBarProps {
  /** How many changes are unsaved; the bar shows while it is above 0. @tr Kaç değişiklik kaydedilmedi; 0'ın üstündeyken çubuk görünür. */
  count: MaybeFn<number>;
  /** Saves the changes (may return a promise: busy while it runs, its error shown in the bar). @tr Değişiklikleri kaydeder (söz döndürebilir: sürerken meşgul, hatası çubukta görünür). */
  onSave?: (() => unknown) | undefined;
  /** Throws the changes away (you put the saved values back). @tr Değişiklikleri atar (kayıtlı değerleri sen geri koyarsın). */
  onDiscard?: Handler<[]> | undefined;
  /** Called with the error when a save fails. @tr Kaydetme başarısız olunca hatayla çağrılır. */
  onError?: Handler<[error: unknown]> | undefined;
  /** "floating" (default: a raised bar pinned to the bottom of its scroll area) or "inline" (a strip in the flow). @tr "floating" (varsayılan: kaydırma alanının altına iğnelenmiş yükseltilmiş çubuk) ya da "inline" (akış içinde şerit). */
  placement?: MaybeFn<"floating" | "inline" | undefined>;
  /** The save shortcut (default "mod+s": Ctrl + S, ⌘ + S on macOS); false: none. @tr Kaydetme kısayolu (varsayılan "mod+s": Ctrl + S, macOS'ta ⌘ + S); false: yok. */
  hotkey?: string | false | undefined;
  /** Unsaved-changes registry (default: the app's dirtyState()); false: no leave warning. @tr Kaydedilmemiş değişiklik kaydı (varsayılan: uygulamanın dirtyState()'i); false: ayrılma uyarısı yok. */
  dirty?: DirtyState | false | undefined;
  /** The dirty-state id (default: generated). @tr Kirli durum kimliği (varsayılan: üretilir). */
  id?: string | undefined;
  /** The name listed in the leave question ("Profile settings"; default the bar's label). @tr Ayrılma sorusunda listelenen ad ("Profil ayarları"; varsayılan çubuğun etiketi). */
  name?: MaybeFn<string | undefined>;
  /** How long "All changes saved" stays after a save, ms (default 1600; 0: none). @tr Kaydettikten sonra "Tüm değişiklikler kaydedildi"nin kalma süresi, ms (varsayılan 1600; 0: yok). */
  savedFor?: number | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: UnsavedChangesBarLabels | undefined;
  /** Icon of the Save button (default a disk; false: none). @tr Kaydet düğmesinin ikonu (varsayılan disk; false: yok). */
  saveIcon?: IconProp;
  /** Icon of the message (default none; your own node or glyph). @tr Mesajın ikonu (varsayılan yok; kendi düğümün ya da glifin). */
  icon?: IconProp;
  /** Content between the message and the buttons (a link to the changes, a hint). @tr Mesaj ile düğmeler arasındaki içerik (değişikliklere bağlantı, bir ipucu). */
  extra?: unknown;
  /** How the bar comes and goes: "slide" (default), "fade", "none" / false, or `(el, shown) => playback`. @tr Çubuğun gelip gidişi: "slide" (varsayılan), "fade", "none" / false ya da `(el, shown) => playback`. */
  motion?: MaybeFn<UnsavedBarMotion | undefined>;
  /** How it draws the eye when a leave is refused: "shake" (default), "pulse", "none" / false, or `(el) => playback`. @tr Ayrılma reddedilince dikkati nasıl çektiği: "shake" (varsayılan), "pulse", "none" / false ya da `(el) => playback`. */
  attention?: MaybeFn<UnsavedBarAttention | undefined>;
  /** Extra classes on the bar. @tr Çubuğa eklenen sınıflar. */
  class?: ClassProp;
}

const frames = (kind: "slide" | "fade", shown: boolean): Keyframe[] => {
  const off = kind === "slide" ? { opacity: 0, transform: "translateY(110%)" } : { opacity: 0 };
  const on = { opacity: 1, transform: "none" };
  return shown ? [off, on] : [on, off];
};
const SHAKE: Keyframe[] = [0, -8, 7, -5, 3, 0].map((x) => ({ transform: `translateX(${x}px)` }));
const PULSE: Keyframe[] = [{ transform: "scale(1)" }, { transform: "scale(1.04)" }, { transform: "scale(1)" }];

/**
 * The sticky "unsaved changes" bar: the count, Discard and Save, a leave warning while dirty and Ctrl / ⌘ + S.
 * `<UnsavedChangesBar count={changes().length} onSave={save} onDiscard={revert} />`
 */
export function UnsavedChangesBar(props: UnsavedChangesBarProps): Element {
  const id = props.id ?? uid("m-unsaved");
  const L = (): UnsavedChangesBarLabels => props.labels ?? {};
  const count = (): number => Math.max(0, val(props.count) ?? 0);
  const busy = signal(false);
  const error = signal<string | null>(null);
  const justSaved = signal(false);
  const alert = signal(false);
  const open = computed(() => count() > 0 || busy() || justSaved() || !!error());
  const barName = (): string => L().bar ?? t`Unsaved changes`;
  const message = (): string => {
    if (busy()) return L().saving ?? t`Saving…`;
    if (justSaved() && !count()) return L().saved ?? t`All changes saved`;
    const n = count();
    return L().message?.(n) ?? (n === 1 ? t`You have 1 unsaved change` : t`You have ${formatCount(n, "full")} unsaved changes`);
  };
  let root!: HTMLElement;
  let playing: Played | void;
  let drawing: Played | void;

  const save = async (): Promise<void> => {
    if (untrack(busy) || !props.onSave) return;
    batch(() => { busy.set(true); error.set(null); justSaved.set(false); });
    try {
      await props.onSave();
      const ms = props.savedFor ?? 1600;
      batch(() => { busy.set(false); if (ms > 0) justSaved.set(true); });
      if (ms > 0) later(() => justSaved.set(false), ms);
    } catch (e) {
      batch(() => { busy.set(false); error.set(L().error?.(errorText(e)) ?? t`Could not save: ${errorText(e)}`); });
      props.onError?.(e);
    }
  };
  const discard = (): void => { batch(() => { error.set(null); justSaved.set(false); }); props.onDiscard?.(); };

  // the leave warning: registered while mounted, dirty while there is something unsaved
  const d = props.dirty === false ? null : (props.dirty ?? dirtyState());
  d?.track(id, () => count() > 0, untrack(() => val(props.name) ?? barName()), props.onSave ? save : undefined);

  // a refused leave (router) or a close warning: draw the eye to the bar
  const notice = (): void => {
    if (!untrack(open)) return;
    const m = untrack(() => val(props.attention)) ?? "shake";
    if (m === false || m === "none") return;
    // the outline stays a moment without motion too (reduced motion keeps this cue)
    alert.set(true);
    later(() => alert.set(false), 1400);
    if (still(m)) return;
    drawing?.cancel?.();
    drawing = typeof m === "function" ? m(root) : play(root, m === "pulse" ? PULSE : SHAKE, { duration: m === "pulse" ? 420 : 460, easing: "out", fill: "none", iterations: m === "pulse" ? 2 : 1 });
  };
  if (d) {
    onManager("dirty:stay", (msg) => { if (((msg.detail as { ids?: string[] } | undefined)?.ids ?? []).includes(id)) notice(); });
    onManager("dirty:unload-warning", () => { if (untrack(count) > 0) notice(); });
  }

  // Ctrl / ⌘ + S while there is something to save (also while typing in a field)
  if (props.hotkey !== false && props.onSave) {
    hotkeys.bind(props.hotkey ?? "mod+s", () => { void save(); }, { inInputs: true, description: () => L().save ?? t`Save`, when: () => untrack(count) > 0 && !untrack(busy) });
  }

  // come and go: the bar stays in the DOM (hidden while closed)
  let first = true;
  effect(() => {
    const on = open();
    untrack(() => {
      if (first || !root) { first = false; if (root) root.hidden = !on; return; }
      const m = val(props.motion) ?? "slide";
      playing?.cancel?.();
      if (on) root.hidden = false;
      if (still(m)) { root.hidden = !on; return; }
      playing = typeof m === "function" ? m(root, on) : play(root, frames(m === "fade" ? "fade" : "slide", on), { duration: on ? 320 : 200, easing: on ? "expo" : "in", fill: "none" });
      if (!on) { const p = playing; void (p?.finished ?? Promise.resolve()).then(() => { if (p === playing && !open()) root.hidden = true; }, () => {}); }
    });
  });

  const combo = props.hotkey === false ? null : props.hotkey ?? "mod+s";
  root = h("section", {
    class: () => cx("m-unsaved", `m-unsaved-${val(props.placement) ?? "floating"}`, open() && "is-open", busy() && "is-busy", !!error() && "is-error", justSaved() && !count() && "is-saved", alert() && "is-alert", val(props.class)),
    "aria-label": barName, hidden: untrack(open) ? null : "", "data-dirty-id": id,
  },
  h("div", { class: "m-unsaved-msg" },
    () => (error() ? ownIcon(undefined, alertCircle, "m-unsaved-icon") : justSaved() && !count() ? ownIcon(undefined, check, "m-unsaved-icon") : ownIcon(props.icon ?? null, check, "m-unsaved-icon")),
    h("span", { class: "m-unsaved-text", role: "status", "aria-live": "polite", "aria-atomic": "true" }, () => (open() ? message() : ""))),
  props.extra != null ? h("div", { class: "m-unsaved-extra" }, props.extra) : null,
  () => (error() ? h("p", { class: "m-unsaved-error", role: "alert" }, error()) : null),
  h("div", { class: "m-unsaved-actions" },
    props.onDiscard ? h(Button, { class: "m-unsaved-discard", size: "sm", variant: "ghost", disabled: () => busy() || !count(), onClick: discard }, () => L().discard ?? t`Discard`) : null,
    props.onSave ? h(Button, {
      class: "m-unsaved-save", size: "sm", variant: "primary", loading: busy, disabled: () => !count() && !error(),
      icon: props.saveIcon === false ? undefined : ownIcon(props.saveIcon ?? undefined, saveIcon, "m-unsaved-save-icon"),
      title: () => (combo ? labelWithKey(L().save ?? t`Save`, combo) : null), "aria-keyshortcuts": combo ? combo.replace(/mod/g, isMac() ? "Meta" : "Control") : null,
      onClick: () => { void save(); },
    }, () => L().save ?? t`Save`) : null)) as HTMLElement;
  return root;
}
