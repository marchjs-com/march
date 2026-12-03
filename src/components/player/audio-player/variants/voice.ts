// "voice": a chat voice message — play, the peaks as bars you can seek on (the Seekbar's own peak bars, or your
// `waveform`), the length, a 1× / 1.5× / 2× chip and an unheard dot that clears on the first play. While it plays the
// other players are lowered (the AudioManager ducks them: the shell registers this player with `duck`).
import { computed, effect, untrack } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { val } from "../../../../ui/util.ts";
import { model } from "../../../../forms/util.ts";
import { PlayButton } from "../../play-button/index.ts";
import { Seekbar } from "../../seekbar/index.ts";
import { TimeDisplay } from "../../time-display/index.ts";
import { Chip } from "../../../actions/chip/index.ts";
import { Badge } from "../../../data/badge/index.ts";
import { Avatar } from "../../../social/avatar/index.ts";
import { type Ctx } from "../shared.ts";

const rateText = (r: number): string => `${String(Math.round(r * 100) / 100).replace(/\.0+$/, "")}×`;

export function voice(ctx: Ctx): Element {
  const p = ctx.player, props = ctx.props;
  const [unheard, setUnheard] = model<boolean>(props, false, "unheard");
  const rates = props.rates ?? [1, 1.5, 2];
  const peaks = computed(() => val(props.peaks) ?? ctx.item()?.peaks ?? flat);
  // the first play clears the dot
  effect(() => { if (p.playing() && untrack(() => !!val(unheard() as boolean))) untrack(() => setUnheard(false)); });
  const cycle = (): void => { const r = untrack(p.rate), i = rates.findIndex((x) => Math.abs(x - r) < 1e-3); p.setRate(rates[(i + 1) % rates.length] ?? 1); };
  const still = ctx.still() ? false : undefined;
  const cover = (): unknown => (typeof props.cover === "string" || ctx.item()?.cover ? h(Avatar, { src: ctx.cover(), name: ctx.artist() || ctx.title(), size: "md", class: "m-ap-voice-avatar" }) : null);
  return h("div", { class: "m-ap-body m-ap-row" },
    ctx.part(props.controlsStart, () => null),
    h(PlayButton, { player: p, size: "md", variant: "solid", class: "m-ap-play", motion: still }),
    h("div", { class: "m-ap-grow m-ap-voice-wave" },
      h(Seekbar, { player: p, size: "sm", motion: still, color: props.color, peaks, waveform: props.waveform, thumb: false, class: "m-ap-voice-seek" }),
      h("div", { class: "m-ap-voice-foot" },
        h(TimeDisplay, { player: p, size: "sm", mode: "elapsed", toggle: false, class: "m-ap-voice-time" }),
        () => (val(unheard() as boolean) ? h(Badge, { dot: true, tone: "primary", label: ctx.text("unheard"), class: "m-ap-unheard" }) : null))),
    ctx.has("speed") ? h(Chip, { size: "sm", class: "m-ap-rate", onClick: cycle }, h("span", { class: "m-sr-only" }, () => `${ctx.text("speed")}: `), () => rateText(p.rate())) : null,
    () => ctx.part(props.cover === undefined ? undefined : typeof props.cover === "string" ? undefined : props.cover, cover),
    ctx.part(props.controlsEnd, () => null));
}

// 40 calm bars when no peaks are known
const flat = Array.from({ length: 40 }, (_, i) => 0.35 + 0.3 * Math.abs(Math.sin(i * 1.7)) * Math.abs(Math.cos(i * 0.6)));
