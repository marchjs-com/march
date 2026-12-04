// The preferences pane of NotificationCenter (per kind: in-app / push / e-mail, quiet hours), loaded when the gear is
// pressed for the first time (import()): most people only read notifications, so Toggle and TimeInput stay out of
// the first download.
import { computed, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { icon as iconOf } from "../../../ui/util.ts";
import { live } from "../../../forms/util.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import type { IconProp } from "../../../icons/types.ts";
import { arrowLeft } from "../../../icons/glyphs/arrowLeft.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { TimeInput } from "../../forms/time-input/index.ts";
import type { NotificationPreferences, NotificationChannel } from "./index.ts";

/** What the pane needs from its NotificationCenter. */
export interface PrefsContext {
  L: (key: string, def: () => string) => string;
  channels: readonly NotificationChannel[];
  kindKeys: readonly string[];
  kindOf: (k: string) => { icon: IconProp; color: ColorToken | undefined; label: () => string };
  channelLabel: (c: NotificationChannel) => string;
  prefs: () => NotificationPreferences;
  changePrefs: (next: NotificationPreferences) => void;
  quietHours: boolean;
  titleId: string;
  inert: () => string | null;
  back: () => void;
  refs: (pane: HTMLElement, back: HTMLElement) => void;
}

/** The preferences pane. */
export function buildPrefs(c: PrefsContext): HTMLElement {
  const { L, prefs, changePrefs, channelLabel, kindOf } = c;
  let paneEl!: HTMLElement, backEl!: HTMLElement;
  const quietNow = (): { on: boolean; from: string; to: string } => prefs().quiet ?? { on: false, from: "22:00", to: "08:00" };
  const quietOn = computed(() => quietNow().on);
  const setQuiet = (q: Partial<{ on: boolean; from: string; to: string }>): void => changePrefs({ ...prefs(), quiet: { ...quietNow(), ...q } });
  const on = (k: string, ch: NotificationChannel): boolean => prefs().kinds?.[k]?.[ch] ?? true;
  const setOn = (k: string, ch: NotificationChannel, v: boolean): void => { const p = prefs(); changePrefs({ ...p, kinds: { ...p.kinds, [k]: { ...p.kinds?.[k], [ch]: v } } }); };
  const el = h("section", { class: "m-notif-prefs", "aria-labelledby": c.titleId, inert: c.inert, ref: (x: HTMLElement) => { paneEl = x; } },
    h("div", { class: "m-notif-head" },
      h(IconButton, { icon: arrowLeft, class: "m-notif-back", label: () => L("back", () => t`Back`), onClick: c.back, ref: (x: HTMLElement) => { backEl = x; } }),
      h("h2", { class: "m-notif-title", id: c.titleId }, () => L("preferences", () => t`Notification settings`))),
    h("div", { class: "m-notif-prefs-body" },
      h("div", { class: "m-notif-pref is-cols", "aria-hidden": "true" }, h("span"), h("span"), c.channels.map((ch) => h("span", { class: "m-notif-pref-ch" }, () => channelLabel(ch)))),
      c.kindKeys.map((k) => { const look = kindOf(k); return h("div", { class: "m-notif-pref", role: "group", "aria-label": look.label },
        h("span", { class: "m-notif-kind", "data-m-color": colorAttr(look.color), "aria-hidden": "true" }, iconOf(look.icon, "m-notif-kind-icon")),
        h("span", { class: "m-notif-pref-name" }, look.label),
        c.channels.map((ch) => h(Toggle, { value: live(() => on(k, ch)), onChange: (v: boolean | null) => setOn(k, ch, !!v), ariaLabel: `${look.label()}: ${channelLabel(ch)}`, class: "m-notif-pref-toggle" }))); }),
      !c.quietHours ? null : h("div", { class: "m-notif-quiet" },
        h(Toggle, { value: live(() => quietOn()), onChange: (v: boolean | null) => setQuiet({ on: !!v }), label: () => L("quiet", () => t`Quiet hours`), class: "m-notif-quiet-toggle" }),
        h("p", { class: "m-notif-quiet-text" }, () => L("quietText", () => t`No push notifications between these hours.`)),
        () => (quietOn() ? untrack(() => h("div", { class: "m-notif-quiet-times" },
          h(TimeInput, { value: live(() => quietNow().from), onChange: (v: string) => setQuiet({ from: v }), ariaLabel: L("from", () => t`From`) }),
          h("span", { "aria-hidden": "true" }, "–"),
          h(TimeInput, { value: live(() => quietNow().to), onChange: (v: string) => setQuiet({ to: v }), ariaLabel: L("until", () => t`Until`) }))) : null))),
  ) as HTMLElement;
  c.refs(paneEl, backEl);
  return el;
}
