// Brand colours: the picture recoloured along up to five given colours (color1…color5; a component fills them from
// its theme tokens), ordered by lightness so shadows take the darkest and highlights the lightest, blended in OKLab.
import { defineVideoFilter } from "../filter.ts";
import { PALETTE, PALETTE_DECL, paletteUniforms } from "../palette-kit.ts";

export const brandColors = defineVideoFilter({
  type: "brand-colors",
  label: "Brand colours",
  group: "color",
  desc: "Recolours the picture with up to five given colours, darkest in the shadows, lightest in the highlights.",
  defaults: {
    color1: "#141428", color2: "#3d5afe", color3: "#00bfa5", color4: "#ffd166", color5: "#fafaf7",
    count: 5, strength: 0.7, chroma: 0.2, keepLuma: true,
  },
  params: {
    color1: { kind: "color", label: "Colour 1" },
    color2: { kind: "color", label: "Colour 2" },
    color3: { kind: "color", label: "Colour 3" },
    color4: { kind: "color", label: "Colour 4" },
    color5: { kind: "color", label: "Colour 5" },
    count: { min: 2, max: 5, step: 1, label: "Colours used" },
    strength: { min: 0, max: 1, step: 0.01 },
    chroma: { min: 0, max: 1, step: 0.01, label: "Keep colour" },
    keepLuma: { kind: "bool", label: "Keep lightness" },
  },
  identity: (p) => !p.strength,
  uniforms: {
    decl: PALETTE_DECL,
    set: (p) => paletteUniforms([p.color1, p.color2, p.color3, p.color4, p.color5].slice(0, Math.max(2, Math.min(5, Math.round(p.count) || 5)))),
  },
  glsl: `${PALETTE}
vec4 fx(vec2 uv){ vec4 c = src(uv); return vec4(paletteMap(c.rgb), c.a); }`,
});
