// CastButton (march/video): the cast / AirPlay button of a player, drawn only where the browser can send the video to
// another screen: the Remote Playback API (`video.remote`, watched with watchAvailability) or Safari's AirPlay
// (`webkitShowPlaybackTargetPicker`). It shows the connection: pressed while connected, a pulse while connecting.
//
// READ prop player | video, label, icon, hideWhenUnavailable, onState
// STATE kind (remote | airplay | none), available, state
// REACT video → remote.watchAvailability / webkitplaybacktargetavailabilitychanged
// ON event remote connecting | connect | disconnect, webkitcurrentplaybacktargetiswirelesschanged   [on()]
// COMPOSE IconButton
// ARIA pressed
// ON click → remote.prompt() | webkitShowPlaybackTargetPicker()
// EMIT state
// CLEANUP cancelWatchAvailability
import "./cast-button.css";
import { h } from "../../../dom/h.ts";
import { signal, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { on, type Handler } from "../../../core/util.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import type { MediaPlayer } from "../../../av/types.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** The connection to the other screen. @tr Diğer ekranla bağlantı. */
export type CastState = "connecting" | "connected" | "disconnected";

export interface CastButtonProps {
  /** The player (march/av MediaPlayer): its element is cast. @tr Oynatıcı (march/av MediaPlayer): öğesi yansıtılır. */
  player?: MediaPlayer | undefined;
  /** The video element without a player (accessor). @tr Oynatıcı yokken video öğesi (erişimci). */
  video?: MaybeFn<HTMLMediaElement | null | undefined>;
  /** Accessible name and tooltip (default "Cast"). @tr Erişilebilir ad ve ipucu (varsayılan "Cast"). */
  label?: MaybeFn<string | undefined>;
  /** Own icon (default a cast glyph; an AirPlay glyph on Safari). @tr Kendi ikonun (varsayılan yansıtma simgesi; Safari'de AirPlay simgesi). */
  icon?: IconProp;
  /** true (default): nothing while no screen is found; false: a disabled button instead. @tr true (varsayılan): ekran bulunmadıkça hiçbir şey; false: yerine devre dışı düğme. */
  hideWhenUnavailable?: MaybeFn<boolean | undefined>;
  /** Called when the connection changes. @tr Bağlantı değişince çağrılır. */
  onState?: Handler<[state: CastState]> | undefined;
  /** Extra class on the button. @tr Düğmeye eklenen sınıf. */
  class?: ClassProp;
}

interface Remote extends EventTarget {
  readonly state?: CastState;
  watchAvailability(cb: (available: boolean) => void): Promise<number>;
  cancelWatchAvailability(id?: number): Promise<void>;
  prompt(): Promise<void>;
}
type AirPlayVideo = HTMLMediaElement & { webkitShowPlaybackTargetPicker?: () => void; webkitCurrentPlaybackTargetIsWireless?: boolean };

const svg = (...paths: string[]): Element => h("svg", { viewBox: "0 0 24 24", class: "m-svg m-cast-icon", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" },
  ...paths.map((d) => h("path", { d })));
const castGlyph = (): Element => svg("M2 8V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6", "M2 12a9 9 0 0 1 8 8", "M2 16a5 5 0 0 1 4 4", "M2 20h.01");
const airplayGlyph = (): Element => svg("M5 17H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-1", "M12 15l5 6H7z");

/** `<CastButton player={player} />`, `<CastButton video={() => $video} hideWhenUnavailable={false} onState={(s) => log(s)} />` */
export function CastButton(props: CastButtonProps): unknown {
  const media = (): HTMLMediaElement | null => (props.video !== undefined ? val(props.video) : props.player?.element()) ?? null;
  const kind = signal<"remote" | "airplay" | null>(null), available = signal(false), state = signal<CastState>("disconnected");
  const set = (s: CastState): void => { if (state.peek() === s) return; state.set(s); props.onState?.(s); };

  effect(() => {
    const v = media();
    untrack(() => {
      kind.set(null); available.set(false); state.set("disconnected");
      if (!v) return;
      const r = (v as HTMLMediaElement & { remote?: Remote }).remote;
      if (r && typeof r.watchAvailability === "function") {
        kind.set("remote");
        state.set(r.state ?? "disconnected");
        on(r, "connecting", () => set("connecting"));
        on(r, "connect", () => set("connected"));
        on(r, "disconnect", () => set("disconnected"));
        let id: number | undefined, live = true;
        r.watchAvailability((a) => { if (live) available.set(!!a); }).then(
          (n) => { id = n; if (!live) r.cancelWatchAvailability(n).catch(() => {}); },
          // no background watching on this device (some phones): the picker itself says whether a screen is there
          (e: unknown) => { if (live && (e as { name?: string } | null)?.name === "NotSupportedError") available.set(true); });
        onCleanup(() => { live = false; if (id != null) r.cancelWatchAvailability(id).catch(() => {}); });
        return;
      }
      const a = v as AirPlayVideo;
      if (typeof a.webkitShowPlaybackTargetPicker === "function" && "WebKitPlaybackTargetAvailabilityEvent" in globalThis) {
        kind.set("airplay");
        on(v, "webkitplaybacktargetavailabilitychanged", (e: Event) => available.set((e as Event & { availability?: string }).availability === "available"));
        on(v, "webkitcurrentplaybacktargetiswirelesschanged", () => set(a.webkitCurrentPlaybackTargetIsWireless ? "connected" : "disconnected"));
      }
    });
  });

  const open = (): void => {
    const v = media();
    if (!v) return;
    if (kind.peek() === "remote") (v as HTMLMediaElement & { remote: Remote }).remote.prompt().catch(() => {});
    else (v as AirPlayVideo).webkitShowPlaybackTargetPicker?.();
  };

  return () => {
    const k = kind();
    if (!k || (!available() && val(props.hideWhenUnavailable) !== false)) return null;
    return h(IconButton, {
      icon: props.icon ?? (k === "airplay" ? airplayGlyph() : castGlyph()),
      label: () => val(props.label) ?? t`Cast`,
      pressed: () => state() === "connected",
      disabled: () => !available(),
      class: () => cx("m-cast", `m-cast-${state()}`, val(props.class)),
      onClick: open,
    });
  };
}
