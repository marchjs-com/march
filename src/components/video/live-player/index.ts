// LivePlayer (march/video): the player of a live stream. A VideoPlayer (march/player) with a LIVE badge whose dot
// pulses while you are at the live edge, a "Go live" button once you fell behind (a pause, a seek back), the viewer count
// rolling (CountRoll) and the live chat beside it (ChatThread + ChatComposer), which a bar button shows and hides. On a
// narrow box the chat goes under the player. Every part can be turned off (`parts`), every text replaced (`labels`),
// every motion stopped.
//
// Semantic pseudocode (semantic-map vocabulary):
//   READ prop src, poster, title, live, viewers, messages, onSend, chat, behindAt, parts, labels, motion
//   STATE chat open (bind), handle
//   DERIVE live edge (seekable / buffered end), behind = edge − time > behindAt
//   COMPOSE VideoPlayer, Badge, CountRoll, Button, IconButton, ChatThread, ChatComposer, LiveStatus
//   ON click Go live → seek(edge) + play
//   FORMAT count     TRANSLATE text      ARIA live (behind / live again, polite)
//   EMIT send, chatChange
import "./live-player.css";
import { h } from "../../../dom/h.ts";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, glyph, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import type { Handler } from "../../../core/util.ts";
import { formatCount } from "../../../ui/format.ts";
import { still } from "../../../motion/engine/parts.ts";
import { eye } from "../../../icons/glyphs/eye.ts";
import { message } from "../../../icons/glyphs/message.ts";
import type { VideoHandle } from "../../../av/types.ts";
import { VideoPlayer, type VideoPlayerProps } from "../../player/video-player/index.ts";
import type { CaptionTrackRef } from "../../player/caption-overlay/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { CountRoll } from "../../social/count-roll/index.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { LiveStatus } from "../../feedback/live-status/index.ts";
import { ChatThread, type ChatMessage } from "../../composite/chat-thread/index.ts";
import { ChatComposer } from "../../composite/chat-composer/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Parts that can be turned off (each default true). @tr Kapatılabilir parçalar (her biri varsayılan true). */
export interface LivePlayerParts { badge?: boolean; goLive?: boolean; viewers?: boolean; chat?: boolean; composer?: boolean }
/** Every text of a LivePlayer. @tr LivePlayer'ın her metni. */
export interface LivePlayerLabels {
  live?: string; goLive?: string; chat?: string; chatRegion?: string; placeholder?: string;
  /** Spoken viewer count. @tr Söylenen izleyici sayısı. */
  viewers?: (n: number) => string;
  /** Said when the view falls behind the live edge. @tr Canlı uçtan geri kalınca söylenir. */
  behind?: string;
  /** Said when the view is at the live edge again. @tr Yeniden canlı uçta olunca söylenir. */
  atLive?: string;
}

export interface LivePlayerProps {
  /** The stream URL (HLS / DASH where the browser plays them, or any video). @tr Yayın adresi. */
  src?: MaybeFn<string | undefined>;
  /** Picture before it plays. @tr Oynamadan önceki görsel. */
  poster?: MaybeFn<string | undefined>;
  /** Stream title (region name, the top bar). @tr Yayın başlığı. */
  title?: MaybeFn<string | undefined>;
  /** Caption languages. @tr Altyazı dilleri. */
  tracks?: MaybeFn<readonly CaptionTrackRef[] | undefined>;
  /** Force the live state (default: the player's `live()`, a stream without an end). @tr Canlı durumunu zorla. */
  live?: MaybeFn<boolean | undefined>;
  /** Watching now. @tr Şu an izleyen sayısı. */
  viewers?: MaybeFn<number | null | undefined>;
  /** The chat messages, oldest first. @tr Sohbet mesajları, en eskisi önce. */
  messages?: MaybeFn<readonly ChatMessage[] | undefined>;
  /** Send a chat message (shows the composer). @tr Sohbet mesajı gönder (yazma alanını gösterir). */
  onSend?: ((text: string) => void) | undefined;
  /** The chat column shown (default true); `bind:chat`. @tr Sohbet sütunu görünür; `bind:chat`. */
  chat?: MaybeFn<boolean | undefined>;
  /** Writes `chat` back (bind:chat). @tr `chat`'i geri yazar. */
  setChat?: ((on: boolean) => void) | undefined;
  /** Called with the new chat state. @tr Yeni sohbet durumuyla çağrılır. */
  onChatChange?: Handler<[on: boolean]> | undefined;
  /** Seconds behind the live edge before Go live shows (10). @tr Canlıya dön düğmesi için geride kalınan saniye (10). */
  behindAt?: number | undefined;
  /** Start playing at once. @tr Hemen oynat. */
  autoplay?: boolean | undefined;
  /** Parts to turn off. @tr Kapatılacak parçalar. */
  parts?: LivePlayerParts | undefined;
  /** More VideoPlayer props. @tr Diğer VideoPlayer prop'ları. */
  player?: Partial<VideoPlayerProps> | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: LivePlayerLabels | undefined;
  /** false: no motion (the pulse, the count roll); reduced motion is respected. @tr false: hareket yok. */
  motion?: MaybeFn<boolean | undefined>;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

/** The live edge of a player: the end of what can be seeked (the stream's window), else of what is buffered. @tr Bir oynatıcının canlı ucu. */
export function liveEdge(p: VideoHandle | null): number {
  if (!p) return 0;
  const s = p.element()?.seekable;
  if (s && s.length) return s.end(s.length - 1);
  const b = p.buffered();
  if (b.length) return b[b.length - 1]!.end;
  const d = p.duration();
  return d > 0 ? d : p.time();
}

/** `<LivePlayer src="/live.m3u8" title="Gece konseri" viewers={$count} messages={$chat} onSend={send} />` */
export function LivePlayer(props: LivePlayerProps): Element {
  const L = (): LivePlayerLabels => props.labels ?? {};
  const on = (k: keyof LivePlayerParts): boolean => props.parts?.[k] !== false;
  const handle = signal<VideoHandle | null>(null);
  const bind = (p: VideoHandle): void => { if (handle.peek() !== p) handle.set(p); };
  const isLive = computed(() => val(props.live) ?? handle()?.live() ?? false);
  const behind = computed(() => { const p = handle(); return !!p && isLive() && liveEdge(p) - p.time() > (props.behindAt ?? 10); });
  const chatOpen = signal(untrack(() => val(props.chat)) !== false);
  effect(() => { const v = val(props.chat); if (v !== undefined) untrack(() => chatOpen.set(v)); });
  const setChat = (v: boolean): void => { chatOpen.set(v); props.setChat?.(v); props.onChatChange?.(v); };
  const hasChat = (): boolean => on("chat") && (props.messages !== undefined || !!props.onSend);

  // said once when the view falls behind and when it is live again (not on the first run)
  const say = signal("");
  let first = true;
  effect(() => { const b = behind(); if (first) { first = false; return; } untrack(() => say.set(b ? L().behind ?? t`Behind the live broadcast` : L().atLive ?? t`Live`)); });

  const goLive = (): void => { const p = handle.peek(); if (!p) return; p.seek(liveEdge(p)); p.play().catch(() => {}); };
  const viewersText = (n: number): string => L().viewers?.(n) ?? t`${formatCount(n)} watching`;

  const top = (p: VideoHandle): unknown => (bind(p), h("div", { class: "m-lp-top" },
    on("badge") ? () => { const b = behind(); return isLive() ? untrack(() => h(Badge, {
      class: cx("m-lp-badge", b && "is-behind"), variant: "solid", tone: "info", size: "md", dot: true,
      pulse: !b && !still(props.motion) ? "ring" : false,
      children: L().live ?? t`LIVE`,
    })) : null; } : null,
    on("viewers") ? () => (val(props.viewers) != null ? h("span", { class: "m-lp-viewers", role: "img", "aria-label": viewersText(val(props.viewers) ?? 0) },
      glyph(eye), h(CountRoll, { value: () => val(props.viewers) ?? 0, format: "compact", roll: () => !still(props.motion) })) : null) : null,
    h("span", { class: "m-lp-title" }, () => val(props.title) ?? "")));

  const overlay = (p: VideoHandle): unknown => (bind(p), on("goLive") ? () => (behind() ? h(Button, {
    class: "m-lp-golive", size: "sm", shape: "pill", variant: "primary", onClick: goLive, children: L().goLive ?? t`Go live`,
  }) : null) : null);

  const controlsEnd = (p: VideoHandle): unknown => (bind(p), hasChat() ? h(IconButton, {
    class: "m-vp-btn m-lp-chat-btn", size: "sm", inverse: true, icon: () => glyph(message), pressed: chatOpen,
    label: () => L().chat ?? t`Chat`, onClick: () => setChat(!chatOpen.peek()),
  }) : null);

  const vp = props.player ?? {};
  return h("div", { class: () => cx("m-lp", hasChat() && chatOpen() && "is-chatting", isLive() && "is-live", behind() && "is-behind", val(props.class)) },
    h(VideoPlayer, {
      ...vp,
      class: cx("m-lp-video", vp.class as string | undefined),
      src: () => val(props.src), poster: () => val(props.poster), title: () => val(props.title), tracks: () => val(props.tracks),
      autoplay: props.autoplay, motion: props.motion,
      onReady: (p: VideoHandle) => { bind(p); vp.onReady?.(p); },
      top, overlay, controlsEnd,
    }),
    () => (hasChat() && chatOpen() ? untrack(() => h("section", { class: "m-lp-chat", "aria-label": L().chatRegion ?? t`Live chat` },
      h(ChatThread, { class: "m-lp-thread", messages: () => val(props.messages) ?? [], label: L().chatRegion ?? t`Live chat`, motion: () => !still(props.motion) }),
      on("composer") && props.onSend ? h(ChatComposer, { class: "m-lp-composer", onSend: (text: string) => props.onSend?.(text), placeholder: L().placeholder ?? t`Say something…`, emoji: true, motion: () => !still(props.motion) }) : null)) : null),
    h(LiveStatus, { class: "m-lp-status", text: say })) as Element;
}
