// CaptureButton (march/capture): the camera's shutter. A round button whose inner disc turns into a rounded square while
// it records (two layers cross-fading on transform / opacity: compositor only), a ring around it that fills with
// `progress` (a story's length, a timer) and a squash on every shot. Four modes: "photo" (a tap takes a photo), "video"
// (a tap starts / stops recording), "hold" (a tap takes a photo, press and hold records until release) and "burst"
// (holding fires onCapture again and again). Pointer press / hold come from the swipe behavior; Space and Enter work
// the same way from the keyboard (holding Space records in "hold" mode).
import "./capture-button.css";
import { signal, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, later, clamp, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { isActivateKey, locked } from "../../../ui/behave.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { swipeable } from "../../../behaviors/swipe/index.ts";
import type { ColorToken } from "../../../theme/colors.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** What a press does. @tr Bir basışın ne yaptığı. */
export type CaptureMode = "photo" | "video" | "hold" | "burst";

export interface CaptureButtonProps {
  /** "photo" (default: a tap = onCapture), "video" (a tap starts / stops recording), "hold" (a tap = photo, press and hold records until release) or "burst" (holding fires onCapture every `burstInterval` ms). @tr "photo" (varsayılan: dokunuş = onCapture), "video" (dokunuş kaydı başlatır / durdurur), "hold" (dokunuş = fotoğraf, basılı tutmak bırakılana dek kaydeder) ya da "burst" (basılı tutmak her `burstInterval` ms'de onCapture çağırır). */
  mode?: MaybeFn<CaptureMode | undefined>;
  /** Recording now (give it to control the state yourself; without it the button keeps its own). @tr Şu an kayıtta (durumu kendin yönetmek için ver; verilmezse düğme kendisininkini tutar). */
  recording?: MaybeFn<boolean | undefined>;
  /** 0–1: how much of the ring around the button is filled (a story's length, a timer); null = no arc. @tr 0–1: düğmenin çevresindeki halkanın ne kadarının dolu olduğu (hikâye uzunluğu, zamanlayıcı); null = yay yok. */
  progress?: MaybeFn<number | null | undefined>;
  /** A photo is taken (a tap; each shot of a burst). @tr Bir fotoğraf çekilir (dokunuş; seri çekimin her karesi). */
  onCapture?: Handler<[]> | undefined;
  /** Recording starts (video tap, hold). @tr Kayıt başlar (video dokunuşu, basılı tutma). */
  onRecordStart?: Handler<[]> | undefined;
  /** Recording ends (second tap, release). @tr Kayıt biter (ikinci dokunuş, bırakma). */
  onRecordEnd?: Handler<[]> | undefined;
  /** ms of pressing that counts as a hold (hold and burst modes). Default 300. @tr Basılı tutma sayılan basış süresi, ms (hold ve burst kipleri). Varsayılan 300. */
  holdMs?: MaybeFn<number | undefined>;
  /** ms between the shots of a burst. Default 120. @tr Seri çekimde kareler arası ms. Varsayılan 120. */
  burstInterval?: MaybeFn<number | undefined>;
  /** Cannot be pressed. @tr Basılamaz. */
  disabled?: MaybeFn<boolean | undefined>;
  /** sm (56 px), md (72 px, default) or lg (88 px). @tr sm (56 px), md (72 px, varsayılan) ya da lg (88 px). */
  size?: MaybeFn<"sm" | "md" | "lg" | undefined>;
  /** Accessible name. Default "Take photo" ("Record" in video mode). @tr Erişilebilir ad. Varsayılan "Take photo" (video kipinde "Record"). */
  label?: MaybeFn<string | undefined>;
  /** Colour token of the record disc and the progress arc. Default "danger" (red). @tr Kayıt diskinin ve ilerleme yayının renk belirteci. Varsayılan "danger" (kırmızı). */
  color?: MaybeFn<ColorToken | undefined>;
  /** false / "none": no squash and no morph animation (reduced motion does the same). @tr false / "none": basma ve dönüşüm animasyonu yok (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra class on the button. @tr Düğmeye eklenen sınıf. */
  class?: ClassProp;
}

/** `<CaptureButton onCapture={shoot} />`, `<CaptureButton mode="hold" progress={$len} onCapture={shoot} onRecordStart={rec.start} onRecordEnd={stop} />` */
export function CaptureButton(props: CaptureButtonProps): Element {
  const own = signal(false);
  const mode = (): CaptureMode => val(props.mode) ?? "photo";
  const rec = (): boolean => (props.recording != null ? !!val(props.recording) : own());
  const off = (): boolean => locked({ disabled: val(props.disabled) });
  const holdMs = (): number => val(props.holdMs) ?? 300;
  let face: HTMLElement | null = null, burst: ReturnType<typeof setTimeout> | null = null, skipClick = false;
  let keyHold: ReturnType<typeof setTimeout> | null = null, keyDown = false, keyHeld = false;

  const squash = (): void => { if (face && !still(props.motion)) play(face, { transform: ["scale(1)", "scale(.86)", "scale(1)"] }, { duration: 240, easing: "out" }); };
  const capture = (): void => { squash(); props.onCapture?.(); };
  const startRec = (): void => { if (rec()) return; own.set(true); props.onRecordStart?.(); };
  const stopRec = (): void => { if (!rec()) return; own.set(false); props.onRecordEnd?.(); };
  const stopBurst = (): void => { if (burst) clearTimeout(burst); burst = null; };
  const shoot = (): void => { capture(); burst = later(shoot, Math.max(30, val(props.burstInterval) ?? 120)); };
  const tap = (): void => {
    if (off()) return;
    if (mode() === "video") { if (rec()) stopRec(); else startRec(); } else capture();
  };
  // a hold: "hold" records, "burst" fires; returns false when this mode has no hold
  const holdStart = (): boolean => {
    if (off()) return false;
    const m = mode();
    if (m === "hold") { startRec(); return true; }
    if (m === "burst") { stopBurst(); shoot(); return true; }
    return false;
  };
  const holdEnd = (): void => { if (mode() === "burst" || burst) stopBurst(); if (mode() === "hold") stopRec(); };
  onCleanup(() => { stopBurst(); if (keyHold) clearTimeout(keyHold); });

  const btn = h("button", {
    type: "button",
    class: () => cx("m-capture-btn", `m-capture-${val(props.size) ?? "md"}`, `m-capture-${mode()}`, rec() && "is-rec", still(props.motion) && "is-still", val(props.class)),
    "data-m-color": () => val(props.color) ?? null,
    disabled: () => off(),
    "aria-label": () => val(props.label) ?? (mode() === "video" ? t`Record` : t`Take photo`),
    "aria-pressed": () => (mode() === "video" || rec() ? String(rec()) : null),
    onPointerDown: () => { skipClick = false; },
    onClick: () => { if (skipClick) { skipClick = false; return; } tap(); },
    onKeyDown: (e: KeyboardEvent) => {
      if (!isActivateKey(e)) return;
      e.preventDefault();
      if (e.repeat || keyDown || off()) return;
      if (e.key === "Enter") { tap(); return; }
      keyDown = true;
      if (mode() === "hold" || mode() === "burst") keyHold = later(() => { keyHold = null; keyHeld = holdStart(); }, holdMs());
    },
    onKeyUp: (e: KeyboardEvent) => {
      if (e.key !== " ") return;
      e.preventDefault();
      if (!keyDown) return;
      keyDown = false;
      if (keyHold) { clearTimeout(keyHold); keyHold = null; tap(); } else if (keyHeld) { keyHeld = false; holdEnd(); } else tap();
    },
  },
  h("svg", { class: "m-capture-ring", viewBox: "0 0 100 100", "aria-hidden": "true", focusable: "false" },
    h("circle", { class: "m-capture-track", cx: 50, cy: 50, r: 46 }),
    h("circle", { class: "m-capture-arc", cx: 50, cy: 50, r: 46, pathLength: 1, transform: "rotate(-90 50 50)",
      "stroke-dasharray": () => { const p = val(props.progress); return p == null ? "0 1" : `${clamp(p, 0, 1).toFixed(4)} 1`; },
      "data-on": () => (val(props.progress) == null ? null : "") })),
  face = h("span", { class: "m-capture-face", "aria-hidden": "true" },
    h("span", { class: "m-capture-disc" }), h("span", { class: "m-capture-square" })) as HTMLElement) as HTMLButtonElement;

  // press and hold from the pointer (the press never becomes a swipe: the threshold is endless)
  swipeable(btn, {
    threshold: Infinity, get holdMs() { return holdMs(); }, disabled: off,
    onHold: () => { if (holdStart()) skipClick = true; },
    onRelease: () => { if (skipClick) holdEnd(); },
  });
  return btn;
}
