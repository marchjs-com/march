// MomentShare (march/social): share "this moment" of a track or a video. A button opens a small panel: the moment in
// big digits, "Start at 1:23" (on by default), a time field to pick another moment, the link (`…#t=1:23`, momentUrl
// from march/av) with Copy, the system share sheet where the browser has one, and a slot for your QR code. With a
// `player` the moment is the player's time when the panel opens. `seekToMoment(player)` is the other half: on page
// load it reads `#t=` from the address and seeks there once the length is known.
import "./moment-share.css";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, rest, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { model, live } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { formatTime, parseTime, parseMoment, momentUrl } from "../../../av/index.ts";
import type { MediaPlayer } from "../../../av/types.ts";
import { link as linkIcon } from "../../../icons/glyphs/link.ts";
import { upload as shareIcon } from "../../../icons/glyphs/upload.ts";
import type { IconProp } from "../../../icons/types.ts";
import type { Placement } from "../../../ui/popover.ts";
import { Button } from "../../actions/button/index.ts";
import { CopyButton } from "../../actions/copy-button/index.ts";
import { Popover } from "../../overlays/popover/index.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** How a link left: copied, or the system share sheet. @tr Bağlantının nasıl gittiği. */
export type MomentShareHow = "copy" | "native";

/** Own texts of MomentShare. @tr MomentShare'in kendi metinleri. */
export interface MomentShareLabels {
  trigger?: string | undefined;
  title?: string | undefined;
  /** "Start at {0}" ({0}: the time). */
  startAt?: string | undefined;
  time?: string | undefined;
  link?: string | undefined;
  copy?: string | undefined;
  copied?: string | undefined;
  share?: string | undefined;
  invalid?: string | undefined;
}

export interface MomentShareProps {
  /** The player whose time is shared (march/av); read when the panel opens. @tr Zamanı paylaşılan oynatıcı (march/av); panel açılırken okunur. */
  player?: MediaPlayer | undefined;
  /** The moment in seconds without a player. @tr Oynatıcı yokken an (saniye). */
  time?: MaybeFn<number | undefined>;
  /** The page link (default: the current address); an old `#t=` is replaced. @tr Sayfa bağlantısı (varsayılan: geçerli adres); eski `#t=` değiştirilir. */
  url?: MaybeFn<string | undefined>;
  /** Title for the share sheet (default: the player's item title). @tr Paylaşım sayfası başlığı (varsayılan: çalan öğenin başlığı). */
  title?: MaybeFn<string | undefined>;
  /** Text for the share sheet. @tr Paylaşım sayfası metni. */
  text?: MaybeFn<string | undefined>;
  /** Put the moment in the link (default true); `bind:startAt`. @tr Anı bağlantıya koy (varsayılan true); `bind:startAt`. */
  startAt?: boolean | undefined;
  /** Called when "Start at" changes. @tr "Şuradan başlat" değişince çağrılır. */
  onStartAtChange?: Handler<[on: boolean]> | undefined;
  /** A time field to pick another moment (default true). @tr Başka bir an seçmek için zaman alanı (varsayılan true). */
  pick?: boolean | undefined;
  /** The Copy button (default true). @tr Kopyala düğmesi (varsayılan true). */
  copy?: boolean | undefined;
  /** The system share sheet button where the browser has one (default true). @tr Tarayıcıda varsa sistem paylaşım düğmesi (varsayılan true). */
  native?: boolean | undefined;
  /** Your QR code (or anything) under the link: `(url) => node`. @tr Bağlantının altında QR kodunuz (ya da herhangi bir şey): `(url) => düğüm`. */
  qr?: ((url: string) => unknown) | undefined;
  /** The panel in place, without a button and popover. @tr Panel yerinde; düğme ve açılır pencere olmadan. */
  inline?: boolean | undefined;
  /** What opens the panel: your node, or text for the default button. @tr Paneli ne açar: kendi düğümünüz ya da varsayılan düğmenin metni. */
  trigger?: unknown;
  /** Icon of the default button (default a link). @tr Varsayılan düğmenin ikonu (varsayılan bağlantı). */
  icon?: IconProp;
  /** Where the panel opens (default bottom-start). @tr Panelin açıldığı yer (varsayılan bottom-start). */
  placement?: Placement | undefined;
  /** Clock text: `(seconds) => "1:23"`. @tr Saat metni: `(saniye) => "1:23"`. */
  format?: ((sec: number) => string) | undefined;
  /** The digits pop when the moment changes; false (or reduced motion) keeps them still. @tr An değişince rakamlar zıplar; false (ya da azaltılmış hareket) sabit tutar. */
  motion?: MaybeFn<boolean | undefined>;
  /** Own texts. @tr Kendi metinleriniz. */
  labels?: MomentShareLabels | undefined;
  /** Called with the link after a copy or a share. @tr Kopyalama ya da paylaşımdan sonra bağlantıyla çağrılır. */
  onShare?: Handler<[url: string, how: MomentShareHow, sec: number | null]> | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
  [attr: string]: unknown;
}

/** The address without its moment. @tr An işareti olmadan adres. */
const bare = (url: string): string => url.replace(/([#&])t=[^&#]*$/, "").replace(/[#&]$/, "");

/**
 * `<MomentShare player={player} />` (a "Share moment" button and its panel), `<MomentShare time={83} url="/ep/4" inline />`.
 */
export function MomentShare(props: MomentShareProps): Element {
  const p = props.player;
  const L = (): MomentShareLabels => props.labels ?? {};
  const now = (): number => Math.max(0, (p ? untrack(p.time) : val(props.time)) || 0);
  const clock = (sec: number): string => (props.format ? props.format(sec) : formatTime(sec));
  const moment = signal(now());
  const field = signal(formatTime(moment.peek()));
  const edited = signal(false);
  const [startAt, setStartAt] = model<boolean>(props, true, "startAt");
  const valid = computed(() => Number.isFinite(parseTime(field())));
  const take = (): void => { const s = now(); moment.set(s); field.set(formatTime(s)); edited.set(false); };
  // inline without a player: follow the `time` prop until the field is edited
  if (props.inline) effect(() => { const s = Math.max(0, (p ? p.time() : val(props.time)) || 0); if (!untrack(edited)) untrack(() => { moment.set(Math.floor(s)); field.set(formatTime(Math.floor(s))); }); });
  const base = (): string => bare(val(props.url) ?? globalThis.location?.href ?? "");
  const link = computed(() => (startAt() && moment() >= 1 ? momentUrl(base(), moment()) : base()));
  const canShare = (): boolean => props.native !== false && typeof globalThis.navigator?.share === "function";
  const title = (): string | undefined => val(props.title) ?? (p ? untrack(p.item)?.title : undefined);

  const share = async (): Promise<void> => {
    const url = untrack(link);
    try {
      const data: ShareData = { url };
      const tt = title(), tx = val(props.text);
      if (tt) data.title = tt;
      if (tx) data.text = tx;
      await globalThis.navigator.share(data);
      props.onShare?.(url, "native", untrack(startAt) ? untrack(moment) : null);
    } catch { /* closed or refused: nothing to do */ }
  };

  const digits = h("span", { class: "m-moment-clock", "aria-hidden": "true" }, () => clock(moment())) as HTMLElement;
  let first = true;
  effect(() => {
    moment(); startAt();
    if (first) { first = false; return; }
    if (!untrack(() => still(props.motion))) play(digits, [{ transform: "scale(.86)", opacity: 0.4 }, { transform: "scale(1)", opacity: 1 }], { duration: 260, easing: "back" });
  });

  const panel = (): unknown => h("div", { class: "m-moment-panel" },
    h("div", { class: () => cx("m-moment-head", !startAt() && "is-off") }, digits,
      h(Toggle, {
        value: live(startAt), setValue: (v: boolean | null) => { setStartAt(!!v); props.onStartAtChange?.(!!v); }, class: "m-moment-start",
        label: live(() => (L().startAt ?? t`Start at {0}`).replace("{0}", clock(moment()))),
      })),
    props.pick !== false ? h(TextInput, {
      class: "m-moment-time", value: field, inputmode: "numeric", "aria-label": live(() => L().time ?? t`Time`), placeholder: "1:23",
      error: live(() => (valid() ? undefined : L().invalid ?? t`Write a time like 1:23`)),
      setValue: (v: string) => { edited.set(true); const s = parseTime(v); if (Number.isFinite(s)) { moment.set(Math.max(0, s)); if (!untrack(startAt)) setStartAt(true); } },
      onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter") field.set(formatTime(untrack(moment))); },
    }) : null,
    h("div", { class: "m-moment-link" },
      h(TextInput, { class: "m-moment-url", value: live(link), readonly: true, "aria-label": live(() => L().link ?? t`Link`), onFocusIn: (e: FocusEvent) => (e.target as HTMLInputElement).select?.() }),
      props.copy !== false ? h(CopyButton, {
        text: link, iconOnly: true, label: live(() => L().copy ?? t`Copy link`), copiedLabel: live(() => L().copied ?? t`Copied`),
        onCopy: () => props.onShare?.(untrack(link), "copy", untrack(startAt) ? untrack(moment) : null),
      }) : null),
    canShare() ? h(Button, { class: "m-moment-share", variant: "primary", size: "sm", block: true, icon: shareIcon, onClick: share }, () => L().share ?? t`Share…`) : null,
    props.qr ? h("div", { class: "m-moment-qr" }, () => props.qr!(link())) : null);

  const attrs = rest(props, OWN);
  if (props.inline) return h("div", { ...attrs, class: () => cx("m-moment", "is-inline", val(props.class)), role: "group", "aria-label": () => L().title ?? t`Share this moment` }, panel()) as Element;
  const trig = props.trigger != null && typeof props.trigger !== "string" ? props.trigger
    : h(Button, { icon: props.icon ?? linkIcon, variant: "secondary", size: "sm" }, () => (typeof props.trigger === "string" ? props.trigger : L().trigger ?? t`Share moment`));
  return h(Popover, {
    ...attrs, class: () => cx("m-moment", val(props.class)), trigger: trig, placement: props.placement ?? "bottom-start", width: "sm",
    title: () => L().title ?? t`Share this moment`, panelClass: "m-moment-pop",
    onOpenChange: (open: boolean) => { if (open) take(); },
  }, panel) as Element;
}

/**
 * On page load: seek `player` to the moment in the address (`#t=1:23`, `?t=83`), once its length is known. Returns
 * the seconds, or null when the address has none.
 * @tr Sayfa açılırken oynatıcıyı adresteki ana (`#t=1:23`) götürür; saniyeyi ya da null döndürür.
 */
export function seekToMoment(player: MediaPlayer, where: { href: string } | string | null = globalThis.location ?? null): number | null {
  const sec = parseMoment(typeof where === "string" ? where : where?.href ?? "");
  if (sec == null) return null;
  if (untrack(player.duration) > 0) { player.seek(sec); return sec; }
  const off = player.on("loadedmetadata", () => { off(); player.seek(sec); });
  return sec;
}

const OWN = ["player", "time", "url", "title", "text", "startAt", "setStartAt", "onStartAtChange", "onChange", "pick", "copy", "native", "qr", "inline", "trigger", "icon", "placement", "format", "motion", "labels", "onShare", "class"];
