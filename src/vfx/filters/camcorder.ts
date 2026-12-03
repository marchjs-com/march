// Camcorder: a home video camera's viewfinder — corner brackets, a blinking REC dot with its label, a battery icon
// and a running seven-segment timecode, all drawn as distance fields in the shader (crisp at any size, with a soft
// shadow to stay legible), over a slightly sharpened, slightly noisy picture.
import { defineVideoFilter } from "../filter.ts";

// "REC" as 5×5 bitmaps (row by row from the top, bit = row * 5 + column); seven-segment digits, bit 0..6 = a..g.
export const CAMCORDER_REC = [18136623, 32554047, 31491134] as const;
export const SEVEN_SEGMENT = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111] as const;

export const camcorder = defineVideoFilter({
  type: "camcorder",
  label: "Camcorder",
  group: "retro",
  desc: "Viewfinder overlay: REC dot, running timecode, battery, corner brackets; slight sharpening and noise.",
  animated: true,
  flashes: true,
  defaults: { sharpen: 0.35, noise: 0.2, overlay: 1, ui: "#ffffff", rec: true, blink: true, timecode: true, battery: true, brackets: true },
  params: {
    sharpen: { min: 0, max: 1, step: 0.01, label: "Sharpen" },
    noise: { min: 0, max: 1, step: 0.01, label: "Noise" },
    overlay: { min: 0, max: 1, step: 0.01, label: "Overlay" },
    ui: { kind: "color", label: "Overlay colour" },
    rec: { kind: "bool", label: "REC" },
    blink: { kind: "bool", label: "Blink" },
    timecode: { kind: "bool", label: "Timecode" },
    battery: { kind: "bool", label: "Battery" },
    brackets: { kind: "bool", label: "Corner brackets" },
  },
  identity: (p) => !p.sharpen && !p.noise && !p.overlay,
  // the REC dot stays lit instead of blinking
  soften: (p, s) => (s >= 1 ? p : { ...p, blink: false }),
  glsl: `
const int REC[3] = int[3](${CAMCORDER_REC.join(", ")});
const int SEG[10] = int[10](${SEVEN_SEGMENT.join(", ")});
float seg7(vec2 p, int bits){
  float hw = 4.5, hh = 8.0;
  vec2 hz = vec2(hw - 1.3, 1.1), vt = vec2(1.1, hh * 0.5 - 1.3);
  float d = 1e3;
  if ((bits & 1) != 0) d = min(d, sdBox(p - vec2(0.0, -hh), hz));
  if ((bits & 2) != 0) d = min(d, sdBox(p - vec2(hw, -hh * 0.5), vt));
  if ((bits & 4) != 0) d = min(d, sdBox(p - vec2(hw, hh * 0.5), vt));
  if ((bits & 8) != 0) d = min(d, sdBox(p - vec2(0.0, hh), hz));
  if ((bits & 16) != 0) d = min(d, sdBox(p - vec2(-hw, hh * 0.5), vt));
  if ((bits & 32) != 0) d = min(d, sdBox(p - vec2(-hw, -hh * 0.5), vt));
  if ((bits & 64) != 0) d = min(d, sdBox(p, hz));
  return d - 0.3;
}
// distance to the "REC" label; lp in glyph dots from its top-left corner
float recLabel(vec2 lp){
  if (lp.x < -2.0 || lp.x > 19.0 || lp.y < -2.0 || lp.y > 7.0) return 1e3;
  float d = 1e3;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){
    vec2 cell = floor(lp) + vec2(float(i), float(j));
    int li = int(floor(cell.x / 6.0));
    int cx = int(cell.x) - li * 6, cy = int(cell.y);
    if (li < 0 || li > 2 || cx > 4 || cy < 0 || cy > 4) continue;
    if (((REC[li] >> (cy * 5 + cx)) & 1) == 0) continue;
    d = min(d, sdBox(lp - cell - 0.5, vec2(0.5)));
  }
  return d;
}
vec4 fx(vec2 uv){
  // picture: a touch of sharpening and video noise
  vec2 o = 1.0 / u_res;
  vec3 c = src(uv).rgb;
  vec3 bl = 0.25 * (src(uv + vec2(o.x, 0.0)).rgb + src(uv - vec2(o.x, 0.0)).rgb + src(uv + vec2(0.0, o.y)).rgb + src(uv - vec2(0.0, o.y)).rgb);
  c += (c - bl) * 1.5 * p_sharpen;
  vec2 np = floor(uv * u_res) + fract(u_time * 13.7) * vec2(71.3, 29.9);
  c += (hash(np) - 0.5) * 0.08 * p_noise + (vec3(hash(np + 1.7), hash(np + 3.1), hash(np + 5.9)) - 0.5) * 0.035 * p_noise;
  c = clamp(c, 0.0, 1.0);
  if (p_overlay <= 0.0) return vec4(c, 1.0);
  // overlay in a frame 360 units tall, y down
  float s = u_res.y / 360.0;
  vec2 P = vec2(uv.x, 1.0 - uv.y) * u_res / s;
  float W = 360.0 * aspect().x, H = 360.0, m = 20.0;
  float D = 1e3;
  if (p_brackets > 0.5){
    vec2 q = vec2(min(P.x, W - P.x), min(P.y, H - P.y));
    D = min(D, min(sdBox(q - vec2(m + 12.0, m), vec2(12.0, 1.0)), sdBox(q - vec2(m, m + 12.0), vec2(1.0, 12.0))));
  }
  float dRed = 1e3;
  if (p_rec > 0.5){
    vec2 dc = vec2(m + 18.0, m + 18.0);
    float lit = p_blink > 0.5 ? step(fract(u_time), 0.6) : 1.0;
    dRed = mix(1e3, length(P - dc) - 5.0, lit);
    D = min(D, recLabel((P - vec2(dc.x + 12.0, dc.y - 5.0)) / 2.0) * 2.0);
  }
  if (p_battery > 0.5){
    vec2 bp = P - vec2(W - m - 34.0, m + 18.0);
    float db = abs(sdBox(bp, vec2(13.0, 6.5))) - 1.0;
    db = min(db, sdBox(bp - vec2(15.5, 0.0), vec2(1.5, 3.0)));
    db = min(db, sdBox(vec2(abs(bp.x) - 7.5, bp.y), vec2(2.8, 3.8)));
    db = min(db, sdBox(bp, vec2(2.8, 3.8)));
    D = min(D, db);
  }
  if (p_timecode > 0.5){
    float adv = 13.0, x0 = W - m - 10.0 - 8.0 * adv, yc = H - m - 20.0;
    float ci = floor((P.x - x0) / adv);
    if (ci >= 0.0 && ci < 8.0 && abs(P.y - yc) < 14.0){
      vec2 lp = P - vec2(x0 + (ci + 0.5) * adv, yc);
      lp.x += lp.y * 0.12;
      int ic = int(ci), grp = ic / 3, pos = ic - grp * 3;
      float t = floor(max(u_time, 0.0));
      float v = grp == 0 ? mod(floor(t / 3600.0), 100.0) : (grp == 1 ? mod(floor(t / 60.0), 60.0) : mod(t, 60.0));
      if (pos == 2) D = min(D, min(length(lp - vec2(0.0, -4.0)), length(lp - vec2(0.0, 4.0))) - 1.6);
      else D = min(D, seg7(lp, SEG[int(pos == 0 ? floor(v / 10.0) : mod(v, 10.0))]));
    }
  }
  float aa = 0.8 / s;
  float shade = (1.0 - smoothstep(0.0, 3.5, min(D, dRed))) * 0.4;
  c *= 1.0 - shade * p_overlay;
  c = mix(c, p_ui, (1.0 - smoothstep(-aa, aa, D)) * p_overlay);
  c = mix(c, vec3(0.95, 0.16, 0.12), (1.0 - smoothstep(-aa, aa, dRed)) * p_overlay);
  return vec4(c, 1.0);
}`,
});
