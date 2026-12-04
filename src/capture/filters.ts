// march/capture/filters: the camera's look presets (CSS filters: they cost nothing, run on the GPU in a <video> and
// are drawn into photos by grabFrame({ filter })). Pixel-level effects (LUTs, beauty, glitch) come from the video
// effects module when it is there; a preset may give `apply` to draw on the canvas instead of `css`.
import { t, messages } from "../core/i18n.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One look for the camera. @tr Kamera için bir görünüm. */
export interface CameraFilter {
  /** Stable id. @tr Kalıcı kimlik. */
  id: string;
  /** Name shown to people. @tr İnsanlara gösterilen ad. */
  label: string;
  /** A CSS filter ("" = none). @tr Bir CSS filtresi ("" = yok). */
  css?: string | undefined;
  /** Draw the effect onto the frame already on the canvas (photos, recordings). @tr Efekti tuvaldeki karenin üstüne çiz (fotoğraf, kayıt). */
  apply?: ((ctx: CanvasRenderingContext2D, width: number, height: number) => void) | undefined;
  /** A colour that stands for it on a swatch. @tr Bir örnekte onu temsil eden renk. */
  swatch?: string | undefined;
}

/** The built-in looks (labels translated when read). @tr Yerleşik görünümler (etiketler okunurken çevrilir). */
export function cameraFilters(): CameraFilter[] {
  return [
    { id: "none", label: t`Natural`, css: "", swatch: "#9aa4b2" },
    { id: "vivid", label: t`Vivid`, css: "saturate(1.45) contrast(1.08)", swatch: "#ff5a36" },
    { id: "warm", label: t`Warm`, css: "sepia(0.25) saturate(1.25) hue-rotate(-8deg) brightness(1.04)", swatch: "#ffb03a" },
    { id: "cool", label: t`Cool`, css: "saturate(1.1) hue-rotate(12deg) brightness(1.03) contrast(1.05)", swatch: "#3a8bff" },
    { id: "mono", label: t`Mono`, css: "grayscale(1) contrast(1.15)", swatch: "#6b6b6b" },
    { id: "noir", label: t`Noir`, css: "grayscale(1) contrast(1.6) brightness(0.9)", swatch: "#1c1c1c" },
    { id: "fade", label: t`Fade`, css: "contrast(0.85) brightness(1.1) saturate(0.8)", swatch: "#c9b8d8" },
    { id: "dream", label: t`Dream`, css: "saturate(1.3) hue-rotate(-20deg) brightness(1.08) contrast(0.92)", swatch: "#ff7ac6" },
    { id: "film", label: t`Film`, css: "sepia(0.35) contrast(1.12) saturate(0.9)", swatch: "#a8875a" },
  ];
}
