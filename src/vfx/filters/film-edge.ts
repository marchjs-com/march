// Film edge: the picture framed as a strip of 35 mm film: the stock's edges at the sides with four sprocket holes per
// frame lit from behind, rounded gate corners, thin frame lines, an edge code and a running frame number printed along
// the margins (seven-segment digits drawn in GLSL, counting at 24 frames a second) and an optional gate weave.
import { defineVideoFilter } from "../filter.ts";

export const filmEdge = defineVideoFilter({
  type: "film-edge",
  label: "Film edge",
  group: "cinematic",
  desc: "Frames the picture as a film strip: sprocket holes, edge code and running frame numbers.",
  animated: true,
  defaults: { stock: "#1b120c", ink: "#f2d49a", width: 0.09, holes: true, numbers: true, weave: 0.2, grain: 0.3 },
  params: {
    stock: { kind: "color", label: "Film stock" },
    ink: { kind: "color", label: "Edge print" },
    width: { min: 0.04, max: 0.2, step: 0.005, label: "Edge width" },
    holes: { kind: "bool", label: "Sprocket holes" },
    numbers: { kind: "bool", label: "Edge numbers" },
    weave: { min: 0, max: 1, step: 0.01, label: "Gate weave" },
    grain: { min: 0, max: 1, step: 0.01, label: "Stock grain" },
  },
  glsl: `
const int SEG[10] = int[10](0x3F, 0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7D, 0x07, 0x7F, 0x6F);
float segBox(vec2 p, vec2 c, vec2 h, float aa){ return smoothstep(aa, -aa, sdBox(p - c, h) - 0.05); }
// one seven-segment digit in a box x -0.5..0.5, y -1..1
float digit(vec2 p, int d, float aa){
  int m = SEG[clamp(d, 0, 9)];
  vec2 hh = vec2(0.3, 0.06), hv = vec2(0.06, 0.36);
  float r = 0.0;
  if ((m & 1) != 0) r = max(r, segBox(p, vec2(0.0, 0.86), hh, aa));
  if ((m & 2) != 0) r = max(r, segBox(p, vec2(0.4, 0.43), hv, aa));
  if ((m & 4) != 0) r = max(r, segBox(p, vec2(0.4, -0.43), hv, aa));
  if ((m & 8) != 0) r = max(r, segBox(p, vec2(0.0, -0.86), hh, aa));
  if ((m & 16) != 0) r = max(r, segBox(p, vec2(-0.4, -0.43), hv, aa));
  if ((m & 32) != 0) r = max(r, segBox(p, vec2(-0.4, 0.43), hv, aa));
  if ((m & 64) != 0) r = max(r, segBox(p, vec2(0.0, 0.0), hh, aa));
  return r;
}
// count digits of a whole number; q.x in character cells (0..count), q.y -1..1
float number(vec2 q, float value, int count, float aa){
  if (q.x < 0.0 || q.x >= float(count) || abs(q.y) > 1.2) return 0.0;
  int i = int(floor(q.x));
  int k = count - 1 - i;
  float v = floor(value + 0.5);
  for (int j = 0; j < 8; j++){ if (j >= k) break; v = floor(v / 10.0 + 0.01); }
  int d = int(v - 10.0 * floor(v / 10.0 + 0.01) + 0.5);
  return digit(vec2((fract(q.x) - 0.5) / 0.62, q.y), d, aa);
}
vec4 fx(vec2 uv){
  float a = u_res.x / u_res.y;
  // gate weave: the strip drifts a hair against the projector gate
  vec2 wv = (vec2(vnoise(vec2(u_time * 3.1, 1.7)), vnoise(vec2(u_time * 2.3, 8.2))) - 0.5) * vec2(0.0025, 0.004) * p_weave;
  vec2 uvw = uv - wv;
  vec2 p = uvw * vec2(a, 1.0);
  float W = p_width, aa = 1.0 / u_res.y;
  // the picture inside the gate (rounded corners, thin frame lines top and bottom)
  vec2 gc = vec2(a * 0.5, 0.5), gh = vec2(a * 0.5 - W, 0.5 - 0.012);
  float gate = smoothstep(aa, -aa, sdBox(p - gc, gh - 0.014) - 0.014);
  vec3 pic = src(clamp(uvw, 0.0, 1.0)).rgb;
  // the stock: base colour with a little grain and a darker outer bevel
  float side = min(p.x, a - p.x);
  vec3 stock = p_stock * (1.0 + (hash(floor(uv * u_res * 0.5) + floor(u_time * 24.0)) - 0.5) * 0.25 * p_grain);
  stock *= 0.8 + 0.2 * smoothstep(0.0, W * 0.12, side);
  vec3 c = stock;
  // sprocket holes, four per frame, lit from behind
  if (p_holes > 0.5){
    float y = fract(p.y * 4.0) - 0.5;
    vec2 hp = vec2(side - W * 0.42, y * 0.25);
    float hd = sdBox(hp, vec2(W * 0.17, 0.062) - 0.012) - 0.012;
    float hole = smoothstep(aa, -aa, hd);
    vec3 light = vec3(0.97, 0.95, 0.9) * (0.88 + 0.12 * smoothstep(-0.02, 0.0, -hd));
    c = mix(c, light * (1.0 - 0.25 * smoothstep(-0.006, 0.0, hd)), hole);
  }
  // edge print: an edge code on the left margin, the running frame number on the right, reading along the strip
  if (p_numbers > 0.5){
    float ch = W * 0.11, adv = ch * 1.15;
    float frame = floor(u_time * 24.0);
    float col = W * 0.8;
    bool left = p.x < a * 0.5;
    vec2 tq = vec2(p.y, (side - col) * (left ? -1.0 : 1.0)) / vec2(adv, ch);
    float ink = 0.0;
    if (left){
      float foot = floor(frame / 16.0);
      ink = number(tq - vec2(0.08 / adv, 0.0), 417263.0, 6, aa / ch) + number(tq - vec2(0.08 / adv + 7.0, 0.0), 1000.0 + foot, 4, aa / ch);
      ink = max(ink, smoothstep(aa, -aa, sdBox(vec2(p.y - 0.62, side - col), vec2(ch * 0.9, ch * 0.18))));
    } else {
      ink = number(tq - vec2(0.15 / adv, 0.0), frame, 6, aa / ch);
      // a small arrow showing the film's direction
      vec2 ap = vec2(p.y - 0.85, side - col);
      ink = max(ink, smoothstep(aa, -aa, max(abs(ap.y) - (ch - ap.x) * 0.9, max(-ap.x - ch, ap.x - ch))));
    }
    c = mix(c, mix(p_stock, p_ink, 0.9), ink * 0.92);
  }
  return vec4(mix(c, pic, gate), 1.0);
}`,
});
