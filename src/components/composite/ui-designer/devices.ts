// The canvas's device widths (their own module: the plugin and the shells name them without loading the canvas).
import { monitor } from "../../../icons/glyphs/monitor.ts";
import { phone } from "../../../icons/glyphs/phone.ts";
import { columns } from "../../../icons/glyphs/columns.ts";

/** A device width: "fill" uses the canvas width; a number is CSS px (with its height for the frame). */
export interface DesignDevice { id: string; label: string; width: number | "fill"; height?: number; icon?: unknown }
/** The canvas's devices: desktop (the canvas width), tablet and phone (fixed frames). */
export const DEVICES: readonly DesignDevice[] = [
  { id: "desktop", label: "Masaüstü", width: "fill", icon: monitor },
  { id: "tablet", label: "Tablet", width: 820, height: 1180, icon: columns },
  { id: "phone", label: "Telefon", width: 390, height: 844, icon: phone },
];
