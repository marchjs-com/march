// ResumePrompt (march/video): the "Resume from 12:34" / "Start over" choice before playback. A glass panel over the
// poster with the title, how far the viewer got (a thin bar and the time), and the two choices; focus goes to Resume.
// It enters on the motion engine (`motion={false}` or reduced motion: no movement).
//
// READ prop position, duration, open, image, title, progress, labels, motion
// FORMAT duration                                   [formatDuration]
// COMPOSE Picture, Progress, Button ×2
// ROLE group ARIA labelledby
// FOCUS move (Resume)
// EMIT resume, restart
// ANIMATE (panel in) RESPECT reduced-motion         [play(), still(props.motion)]
import "./resume-prompt.css";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { uid, later, clamp, type Handler } from "../../../core/util.ts";
import { formatDuration } from "../../../ui/format.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { Picture } from "../../media/picture/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { Button } from "../../actions/button/index.ts";
import { play as playGlyph } from "../../../icons/glyphs/play.ts";
import tr from "./tr.ts";

messages("tr", tr);

export interface ResumePromptProps {
  /** Where the viewer stopped (seconds). @tr İzleyicinin kaldığı yer (saniye). */
  position: MaybeFn<number>;
  /** Length of the video (seconds). @tr Videonun süresi (saniye). */
  duration?: MaybeFn<number | undefined>;
  /** Shown (accessor). @tr Gösteriliyor (erişimci). */
  open: MaybeFn<boolean | undefined>;
  /** Resume pressed: with the position. @tr Devam et basıldı: konumla. */
  onResume?: Handler<[position: number]> | undefined;
  /** Start over pressed. @tr Baştan başla basıldı. */
  onRestart?: Handler<[]> | undefined;
  /** Poster behind the panel (URL). @tr Panelin arkasındaki poster (adres). */
  image?: MaybeFn<string | undefined>;
  /** Title above the choices. @tr Seçeneklerin üstündeki başlık. */
  title?: MaybeFn<string | undefined>;
  /** The watched bar with the times (default true; needs `duration`). @tr Süreleriyle izlenen çubuğu (varsayılan true; `duration` gerekir). */
  progress?: MaybeFn<boolean | undefined>;
  /** Own texts: resume `(time) => …`, restart, watched `(time, total) => …`. @tr Kendi metinlerin: resume `(time) => …`, restart, watched `(time, total) => …`. */
  labels?: { resume?: (time: string) => string; restart?: string; watched?: (time: string, total: string) => string } | undefined;
  /** Entrance: "rise" (default), "fade" or false (no movement). @tr Giriş: "rise" (varsayılan), "fade" ya da false (hareketsiz). */
  motion?: MaybeFn<"rise" | "fade" | false | undefined>;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

/** `<ResumePrompt open={$ask} position={754} duration={2580} title="The Lighthouse" onResume={(s) => player.seek(s)} onRestart={() => player.seek(0)} />` */
export function ResumePrompt(props: ResumePromptProps): Element {
  const id = uid("m-resume");
  const L = (): NonNullable<ResumePromptProps["labels"]> => props.labels ?? {};

  const panel = (): Element => {
    const pos = Math.max(0, val(props.position) ?? 0), dur = val(props.duration) ?? 0, title = val(props.title), img = val(props.image), m = val(props.motion);
    const at = formatDuration(pos * 1000), total = dur > 0 ? formatDuration(dur * 1000) : "";
    const resume = h(Button, { class: "m-resume-go", variant: "primary", size: "lg", icon: playGlyph, onClick: () => props.onResume?.(pos),
      children: L().resume?.(at) ?? t`Resume from ${at}` }) as HTMLElement;
    const showBar = val(props.progress) !== false && dur > 0;
    const el = h("div", { class: "m-resume-veil" },
      img ? h(Picture, { src: img, alt: "", fit: "cover", class: "m-resume-img" }) : null,
      h("div", { class: "m-resume-panel", role: "group", "aria-labelledby": title ? `${id}-t` : null, "aria-label": title ? null : t`Resume playback` },
        title ? h("h2", { class: "m-resume-title", id: `${id}-t` }, title) : null,
        showBar ? h("div", { class: "m-resume-progress" },
          h(Progress, { class: "m-resume-bar", variant: "line", inverse: true, value: clamp((pos / dur) * 100, 0, 100), ariaLabel: t`Watched`,
            valueText: () => L().watched?.(at, total) ?? t`${at} of ${total}` }),
          h("span", { class: "m-resume-time", "aria-hidden": "true" }, L().watched?.(at, total) ?? t`${at} of ${total}`)) : null,
        h("div", { class: "m-resume-actions" },
          resume,
          h(Button, { class: "m-resume-restart", variant: "ghost", size: "lg", onClick: () => props.onRestart?.(), children: L().restart ?? t`Start over` })))) as Element;
    if (!still(m)) {
      const p = el.querySelector(".m-resume-panel") as Element;
      play(p, m === "fade" ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: "translateY(20px) scale(.97)" }, { opacity: 1, transform: "none" }], { duration: 460, easing: "expo" });
    }
    later(() => resume.focus(), 0);
    return el;
  };
  return h("div", { class: () => cx("m-resume", val(props.class)) }, () => (val(props.open) ? panel() : null)) as Element;
}
