// UpdatePrompt (march/app): "a new version is ready" over march/sw. When the service worker has a new version
// waiting (swState "update") a card floats into a corner of the page (or a band along an edge, or inline): Reload
// switches to it (applyUpdate, which reloads once the new worker takes over), Later puts the prompt away for a while
// (snooze). Optional: the version, a "what's new" list and a progress bar while the new version installs. `state` and
// `onUpdate` drive it without a service worker (demos, an app's own update check). It never reloads on its own: only
// the press of Reload does. Every text, part and motion can be replaced or switched off.
//
//   <UpdatePrompt />                                                   // follows march/sw
//   <UpdatePrompt version="2.4" notes={["Faster search", "Dark mode for charts"]} snooze={600000} />
//   <UpdatePrompt state={$state} progress={$pct} onUpdate={() => reloadApp()} variant="band" position="top" />
import "./update-prompt.css";
import { signal, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { Portal } from "../../../dom/portal.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, val, later, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { sparkles } from "../../../icons/glyphs/sparkles.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { swState, applyUpdate } from "../../../sw/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { LiveStatus } from "../../feedback/live-status/index.ts";
import { Disclosure } from "../../layout/disclosure/index.ts";
import { presence, type PresenceFn } from "../offline-band/presence.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Where the update is: none, a new version installing, or one ready to switch to. */
export type UpdatePromptState = "idle" | "installing" | "ready";
/** Texts of an UpdatePrompt. */
export interface UpdatePromptTexts {
  title?: string | undefined; text?: string | undefined; installing?: string | undefined; reload?: string | undefined;
  later?: string | undefined; whatsNew?: string | undefined;
  /** The version line: gets the version ("Version 2.4"). */
  version?: ((v: string) => string) | undefined;
}

export interface UpdatePromptProps {
  /** Drive it yourself: "idle", "installing" or "ready" (default: from march/sw, "ready" while a new version waits). @tr Kendin sür: "idle", "installing" ya da "ready" (varsayılan: march/sw'den, yeni sürüm beklerken "ready"). */
  state?: MaybeFn<UpdatePromptState | undefined>;
  /** Called by Reload (default: applyUpdate() of march/sw); a returned promise keeps the button busy. @tr Yeniden yükle ile çağrılır (varsayılan: march/sw'nin applyUpdate()'i); dönen söz bitene dek düğme meşgul. */
  onUpdate?: (() => unknown) | undefined;
  /** How long Later puts it away (ms, default 30 minutes); `false` has no Later button. @tr Sonra'nın onu ne kadar kaldırdığı (ms, varsayılan 30 dakika); `false` Sonra düğmesi yok. */
  snooze?: number | false | undefined;
  /** Called when Later is pressed, with the time it comes back (epoch ms). @tr Sonra'ya basılınca, geri geleceği zamanla (epoch ms) çağrılır. */
  onSnooze?: Handler<[until: number]> | undefined;
  /** "card" (default: a floating card) or "band" (a full-width strip). @tr "card" (varsayılan: yüzen kart) ya da "band" (tam genişlik şerit). */
  variant?: "card" | "band" | undefined;
  /** "bottom" (default), "top" (the page's edge; a card sits in the end corner) or "inline" where it is written. @tr "bottom" (varsayılan), "top" (sayfanın kenarı; kart son köşeye oturur) ya da yazıldığı yerde "inline". */
  position?: "top" | "bottom" | "inline" | undefined;
  /** The new version ("2.4"), shown beside the title. @tr Yeni sürüm ("2.4"), başlığın yanında gösterilir. */
  version?: MaybeFn<string | null | undefined>;
  /** What's new: a list of lines (text or nodes) behind a "What's new" disclosure. @tr Yenilikler: "Yenilikler" açılırının ardında satır listesi (metin ya da düğüm). */
  notes?: MaybeFn<readonly unknown[] | null | undefined>;
  /** The "what's new" list open at first (default false). @tr "Yenilikler" listesi başta açık (varsayılan false). */
  notesOpen?: boolean | undefined;
  /** Install progress 0–100 while "installing" (unset: an indeterminate bar). @tr "installing" sırasında kurulum ilerlemesi 0–100 (boş: belirsiz çubuk). */
  progress?: MaybeFn<number | null | undefined>;
  /** Own texts: title, text, installing, reload, later, whatsNew, version. @tr Kendi metinlerin: title, text, installing, reload, later, whatsNew, version. */
  texts?: MaybeFn<UpdatePromptTexts | undefined>;
  /** The icon (default: sparkles), `false` none. @tr İkon (varsayılan: ışıltılar), `false` yok. */
  icon?: IconProp;
  /** How it comes and goes: "slide" (default), "pop", "fade", "none" / false, or `(el, shown) => …`. @tr Nasıl gelip gider: "slide" (varsayılan), "pop", "fade", "none" / false ya da `(el, shown) => …`. */
  motion?: "slide" | "pop" | "fade" | "none" | false | PresenceFn | undefined;
  /** Extra classes on the prompt. @tr İsteme eklenen sınıflar. */
  class?: ClassProp;
}

let ids = 0;

/** `<UpdatePrompt />`, `<UpdatePrompt version="2.4" notes={[…]} />`, `<UpdatePrompt state={$s} onUpdate={reload} variant="band" />` */
export function UpdatePrompt(props: UpdatePromptProps): unknown {
  const pos = props.position ?? "bottom";
  const variant = props.variant ?? "card";
  const titleId = `m-update-prompt-${++ids}`;
  const state = (): UpdatePromptState => (props.state !== undefined ? val(props.state) ?? "idle" : swState() === "update" ? "ready" : "idle");
  const tx = (): UpdatePromptTexts => val(props.texts) ?? {};
  const ready = (): boolean => state() === "ready";

  // Later: away for `snooze` ms (the timer belongs to this effect, so it ends with the prompt)
  const snoozed = signal(false);
  effect(() => { if (snoozed()) later(() => snoozed.set(false), Number(props.snooze) || 1800000); });
  const snooze = (): void => {
    if (props.snooze === false) return;
    snoozed.set(true);
    props.onSnooze?.(Date.now() + (Number(props.snooze) || 1800000));
  };
  const busy = signal(false);
  const update = (): void => {
    const r = props.onUpdate ? props.onUpdate() : applyUpdate();
    if (r && typeof (r as Promise<unknown>).then === "function") { busy.set(true); void (r as Promise<unknown>).then(() => busy.set(false), () => busy.set(false)); }
  };

  const glyph = h("span", { class: "m-update-prompt-icon", "aria-hidden": "true" }, ownIcon(props.icon, sparkles, "m-update-prompt-glyph")) as HTMLElement;
  const notes = (): unknown => {
    const list = val(props.notes);
    if (!ready() || !list?.length) return null;
    return h(Disclosure, { class: "m-update-prompt-notes", open: props.notesOpen ?? false, title: () => tx().whatsNew ?? t`What's new` },
      h("ul", { class: "m-update-prompt-list" }, list.map((n) => h("li", {}, n))));
  };
  const card = h("div", {
    class: () => cx("m-update-prompt", `m-update-prompt-${variant}`, `m-update-prompt-${pos}`, val(props.class)),
    role: "region", "aria-labelledby": titleId, "data-state": state,
    onKeyDown: (e: KeyboardEvent) => { if (e.key === "Escape" && props.snooze !== false) { e.stopPropagation(); snooze(); } },
  },
  props.icon === false || props.icon === null ? null : glyph,
  h("div", { class: "m-update-prompt-main" },
    h("p", { class: "m-update-prompt-title", id: titleId },
      h("span", {}, () => (ready() ? tx().title ?? t`A new version is ready` : tx().installing ?? t`Getting the new version…`)),
      () => { const v = val(props.version); return v ? h("span", { class: "m-update-prompt-version" }, tx().version?.(v) ?? t`Version ${v}`) : null; }),
    () => (ready() ? h("p", { class: "m-update-prompt-text" }, () => tx().text ?? t`Reload to switch to it; it takes a second.`) : null),
    () => (ready() ? null : h(Progress, { class: "m-update-prompt-progress", size: "sm", value: () => val(props.progress) ?? null, ariaLabel: () => tx().installing ?? t`Getting the new version…` })),
    notes),
  h("div", { class: "m-update-prompt-actions" },
    () => (ready() ? h(Button, { variant: "primary", size: "sm", class: "m-update-prompt-reload", loading: busy, onClick: update }, () => tx().reload ?? t`Reload`) : null),
    props.snooze === false ? null : h(Button, { variant: "ghost", size: "sm", class: "m-update-prompt-later", onClick: snooze }, () => tx().later ?? t`Later`))) as HTMLElement;

  const FROM: Record<string, string> = { top: "translateY(-24px)", bottom: "translateY(24px)", inline: "translateY(8px)" };
  const there = presence(() => state() !== "idle" && !snoozed(), () => card, {
    motion: () => props.motion ?? "slide",
    enter: 520,
    frames: (m) => [{ opacity: 0, transform: m === "fade" ? "none" : m === "pop" ? "scale(.9)" : `${FROM[pos]}${variant === "card" ? " scale(.97)" : ""}` }, { opacity: 1, transform: "none" }],
  });
  // the icon turns in when the new version becomes ready
  let was = false;
  effect(() => {
    const r = ready() && there();
    if (r && !was && typeof props.motion !== "function" && !still(props.motion)) untrack(() => play(glyph, [{ transform: "rotate(-120deg) scale(.4)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 640, easing: "back", fill: "backwards" }));
    was = r;
  });

  return [
    pos === "inline" ? () => (there() ? card : null) : () => (there() ? h(Portal, { layer: "toast", children: card }) : null),
    h(LiveStatus, { visible: false, class: "m-update-prompt-live", text: () => (state() === "ready" && !snoozed() ? tx().title ?? t`A new version is ready` : "") }),
  ];
}
