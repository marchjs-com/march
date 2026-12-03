// Mood palette: the picture recoloured along a named palette of 3–5 colours (calm, warm, moody, vivid, pastel, noir,
// sunset, ocean, forest, neon): its lightness picks a place on the palette, blended in OKLab so gradients stay clean;
// some of its own colour and, optionally, its exact lightness can be kept.
import { defineVideoFilter } from "../filter.ts";
import { PALETTE, PALETTE_DECL, paletteUniforms } from "../palette-kit.ts";

/** The moods and their colours (any order: they are sorted dark → light). @tr Ruh halleri ve renkleri. */
export const MOODS = {
  calm: ["#1f3b4d", "#4f7c8a", "#8fb3b0", "#d6e4dc", "#f4f1ea"],
  warm: ["#3b1f14", "#8a3b1e", "#d9822b", "#f2c57c", "#fff1d6"],
  moody: ["#0e1116", "#23303b", "#4a5a63", "#8c8a7d", "#c9c0ad"],
  vivid: ["#14213d", "#6a0dad", "#e63946", "#ff9f1c", "#ffe66d"],
  pastel: ["#7a6f9b", "#a8c5e2", "#f6b6c8", "#fbe3b8", "#fdf8f2"],
  noir: ["#050505", "#2b2b2b", "#6e6e6e", "#bdbdbd", "#f5f5f0"],
  sunset: ["#2d1b3d", "#7b2d5b", "#d1495b", "#f79256", "#fbd87f"],
  ocean: ["#03192b", "#0b4f6c", "#1f8a9c", "#7ccad5", "#e0f7f4"],
  forest: ["#0f1f14", "#2d4a2b", "#5f7a3a", "#a3b87a", "#e6e2c3"],
  neon: ["#0a0014", "#7209b7", "#f72585", "#4cc9f0", "#b8f7ff"],
} as const;
type Mood = keyof typeof MOODS;
const NAMES = Object.keys(MOODS) as Mood[];

export const moodPalette = defineVideoFilter({
  type: "mood-palette",
  label: "Mood palette",
  group: "color",
  desc: "Recolours the picture along a named mood palette (calm, warm, moody, vivid, pastel, noir, sunset, ocean, forest, neon).",
  defaults: { mood: "calm" as Mood, strength: 0.7, chroma: 0.25, keepLuma: true },
  params: {
    mood: { kind: "choice", options: NAMES, labels: ["Calm", "Warm", "Moody", "Vivid", "Pastel", "Noir", "Sunset", "Ocean", "Forest", "Neon"] },
    strength: { min: 0, max: 1, step: 0.01 },
    chroma: { min: 0, max: 1, step: 0.01, label: "Keep colour" },
    keepLuma: { kind: "bool", label: "Keep lightness" },
  },
  identity: (p) => !p.strength,
  uniforms: { decl: PALETTE_DECL, set: (p) => paletteUniforms(MOODS[p.mood] ?? MOODS.calm) },
  glsl: `${PALETTE}
vec4 fx(vec2 uv){ vec4 c = src(uv); return vec4(paletteMap(c.rgb), c.a); }`,
});
