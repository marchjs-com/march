// Title templates and the essential-graphics panel model (march/video/pro/motion/templates): a template is a comp
// plus exposed fields (text, color, number, checkbox, font) that point at a layer property; applying values returns a
// new comp. Built-in templates (lower third, title card, end card, call to action) are plain data with default motion.
//
// Pseudocode (semantic-map vocabulary):
//   READ prop template fields|values
//   VALIDATE value per field kind (clamp min/max, color tuple, text length, safe path keys)
//   DERIVE target (layer by id or name → property path; keyed props keep their timing)
//   EMIT new comp (pure)
import type { Color, Comp, Key, Layer, Prop } from "./comp.ts";
import { newLayer, stat } from "./comp.ts";
import { easyEase } from "./keys.ts";
import type { ShapeItem } from "./shapes.ts";

export type FieldKind = "text" | "color" | "number" | "checkbox" | "font";
export interface Field {
  id: string;
  label: string;
  kind: FieldKind;
  /** Layer id or name, and a dotted path inside it ("text.text", "solid.color", "shapes.1.color", "enabled"). */
  target: { layer: string; path: string };
  min?: number | undefined;
  max?: number | undefined;
}
export interface Template { id: string; name: string; comp: Comp; fields: Field[] }

const BAD = new Set(["__proto__", "prototype", "constructor"]);
const keysOf = (path: string): (string | number)[] | null => {
  const parts = path.split(".").slice(0, 16);
  if (parts.some((p) => !p || BAD.has(p))) return null;
  return parts.map((p) => (/^\d+$/.test(p) ? Number(p) : p));
};
const own = (o: unknown, k: string | number): unknown =>
  o && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k) ? (o as Record<string, unknown>)[k as string] : undefined;
const getIn = (o: unknown, ks: readonly (string | number)[]): unknown => ks.reduce(own, o);
const setIn = (o: unknown, ks: readonly (string | number)[], v: unknown): unknown => {
  if (!ks.length) return v;
  const [k, ...rest] = ks as [string | number, ...(string | number)[]];
  const next = setIn(own(o, k), rest, v);
  if (Array.isArray(o) && typeof k === "number") { const a = o.slice(); a[k] = next; return a; }
  return { ...(o && typeof o === "object" ? o : {}), [k]: next };
};

const findLayer = (c: Comp, ref: string): Layer | undefined => c.layers.find((l) => l.id === ref) ?? c.layers.find((l) => l.name === ref);
const isProp = (x: unknown): x is Prop<unknown> => !!x && typeof x === "object" && ("value" in x || "keys" in x);

/** A value checked for its field kind (undefined when invalid). */
export const coerce = (f: Field, v: unknown): unknown => {
  switch (f.kind) {
    case "text": case "font": return typeof v === "string" ? v.slice(0, f.kind === "font" ? 200 : 2000) : undefined;
    case "checkbox": return typeof v === "boolean" ? v : undefined;
    case "number": return typeof v === "number" && Number.isFinite(v) ? Math.min(f.max ?? Infinity, Math.max(f.min ?? -Infinity, v)) : undefined;
    case "color": return Array.isArray(v) && v.length >= 3 && v.length <= 4 && v.every((x) => typeof x === "number" && Number.isFinite(x))
      ? [...v.slice(0, 3), v[3] ?? 1].map((x) => Math.min(1, Math.max(0, x))) : undefined;
  }
};

/** Current value of a field in a comp (the first key's value for keyed props). */
export const fieldValue = (c: Comp, f: Field): unknown => {
  const l = findLayer(c, f.target.layer), ks = keysOf(f.target.path);
  if (!l || !ks) return undefined;
  const x = getIn(l, ks);
  return isProp(x) ? ("keys" in x ? x.keys[0]?.v : x.value) : x;
};

/** The template's fields with their current values (the essential-graphics panel). */
export const exposedFields = (tpl: Template): (Field & { value: unknown })[] => tpl.fields.map((f) => ({ ...f, value: fieldValue(tpl.comp, f) }));

/**
 * Applies field values (by field id) to the template's comp. Text, color and font values on keyed props replace every
 * key's value (the motion stays); other keyed props become static. Invalid values and unknown ids are ignored.
 */
export const applyFields = (tpl: Template, values: Readonly<Record<string, unknown>>): Comp => {
  let comp = tpl.comp;
  for (const f of tpl.fields) {
    if (!Object.prototype.hasOwnProperty.call(values, f.id)) continue;
    const v = coerce(f, values[f.id]), ks = keysOf(f.target.path), l = findLayer(comp, f.target.layer);
    if (v === undefined || !ks || !l) continue;
    const cur = getIn(l, ks);
    const next = !isProp(cur) ? v
      : "keys" in cur && f.kind !== "number" && f.kind !== "checkbox" ? { ...cur, keys: cur.keys.map((k) => ({ ...k, v })) }
      : cur.expr ? { value: v, expr: cur.expr } : { value: v };
    const nl = setIn(l, ks, next) as Layer;
    comp = { ...comp, layers: comp.layers.map((x) => (x === l ? nl : x)) };
  }
  return comp;
};

// ---- built-in templates -----------------------------------------------------------------------------------------
const W = 1920, H = 1080, FPS = 30;
const k = <T>(t: number, v: T, ease = true): Key<T> => (ease ? easyEase({ t, v }) : { t, v });
/** Fast-out, gentle-in: a lively entrance. */
const enter = <T>(t: number, v: T): Key<T> => ({ t, v, interp: "bezier", easeOut: { speed: 0, influence: 0.1 }, easeIn: { speed: 0, influence: 0.8 } });
const keys = <T>(...ks: Key<T>[]): Prop<T> => ({ keys: ks });
const text = (id: string, s: string, size: number, color: Color, rest: Partial<Layer> = {}, dur = 5): Layer =>
  newLayer(id, "text", { ...rest, text: { text: stat(s), size, font: "Inter, system-ui, sans-serif", fill: stat(color), ...rest.text } }, dur);
const shape = (id: string, items: ShapeItem[], rest: Partial<Layer> = {}, dur = 5): Layer => newLayer(id, "shape", { ...rest, shapes: items }, dur);
const comp = (id: string, name: string, layers: Layer[], duration = 5, background?: Color): Comp =>
  ({ id, name, width: W, height: H, fps: FPS, duration, layers, ...(background ? { background } : {}) });
const WHITE: Color = [1, 1, 1, 1], INK: Color = [0.07, 0.08, 0.1, 1], ACCENT: Color = [0.98, 0.42, 0.2, 1];

/** Lower third: an accent bar wipes in, the name and title slide up behind it, all leave at the end. */
export const lowerThird = (): Template => ({
  id: "lower-third", name: "Lower third",
  comp: comp("lower-third", "Lower third", [
    text("name", "Ayşe Yılmaz", 64, WHITE, {
      opacity: keys(k(0.2, 0), k(0.7, 100), k(4.3, 100), k(4.8, 0)),
      transform: { anchor: stat([0, 0]), position: keys(enter(0.2, [150, 880]), k(0.8, [150, 850])), scale: stat([100, 100]), rotation: stat(0) },
    }),
    text("title", "Director of Photography", 36, [1, 1, 1, 0.8], {
      opacity: keys(k(0.35, 0), k(0.85, 100), k(4.3, 100), k(4.8, 0)),
      transform: { anchor: stat([0, 0]), position: keys(enter(0.35, [152, 945]), k(0.95, [152, 915])), scale: stat([100, 100]), rotation: stat(0) },
    }),
    shape("bar", [{ type: "rect", size: stat([10, 150]), position: stat([5, 0]) }, { type: "fill", color: stat(ACCENT) }], {
      transform: { anchor: stat([0, 0]), position: stat([120, 870]), scale: keys(enter(0, [100, 0]), k(0.45, [100, 100]), k(4.4, [100, 100]), k(4.9, [100, 0])), rotation: stat(0) },
    }),
  ]),
  fields: [
    { id: "name", label: "Name", kind: "text", target: { layer: "name", path: "text.text" } },
    { id: "title", label: "Title", kind: "text", target: { layer: "title", path: "text.text" } },
    { id: "showTitle", label: "Show title", kind: "checkbox", target: { layer: "title", path: "enabled" } },
    { id: "accent", label: "Accent", kind: "color", target: { layer: "bar", path: "shapes.1.color" } },
    { id: "font", label: "Font", kind: "font", target: { layer: "name", path: "text.font" } },
  ],
});

/** Title card: letters rise in one after another over a deep background; the subtitle fades in after. */
export const titleCard = (): Template => ({
  id: "title-card", name: "Title card",
  comp: comp("title-card", "Title card", [
    text("title", "Kış Masalı", 160, WHITE, {
      transform: { anchor: stat([0, 0]), position: stat([W / 2, H / 2]), scale: stat([100, 100]), rotation: stat(0) },
      text: {
        text: stat("Kış Masalı"), justify: "center",
        animators: [{
          name: "Rise", selectors: [{ shape: "rampUp", start: stat(0), end: stat(30), offset: keys(k(0.2, -30), k(1.6, 100)) }],
          props: { opacity: stat(0), position: stat([0, 60]), blur: stat(12) },
        }],
      },
    }),
    text("subtitle", "a short film", 48, [1, 1, 1, 0.7], {
      opacity: keys(k(1.4, 0), k(2.2, 100)),
      transform: { anchor: stat([0, 0]), position: stat([W / 2, H / 2 + 110]), scale: stat([100, 100]), rotation: stat(0) },
      text: { text: stat("a short film"), justify: "center", tracking: 200 },
    }),
    newLayer("bg", "solid", { solid: { color: stat([0.06, 0.08, 0.16, 1]) } }),
  ]),
  fields: [
    { id: "title", label: "Title", kind: "text", target: { layer: "title", path: "text.text" } },
    { id: "subtitle", label: "Subtitle", kind: "text", target: { layer: "subtitle", path: "text.text" } },
    { id: "color", label: "Text color", kind: "color", target: { layer: "title", path: "text.fill" } },
    { id: "background", label: "Background", kind: "color", target: { layer: "bg", path: "solid.color" } },
    { id: "font", label: "Font", kind: "font", target: { layer: "title", path: "text.font" } },
  ],
});

/** End card: a heading and two rounded slots for the next videos glide in. */
export const endCard = (): Template => ({
  id: "end-card", name: "End card",
  comp: comp("end-card", "End card", [
    text("heading", "Thanks for watching", 72, WHITE, {
      opacity: keys(k(0, 0), k(0.6, 100)),
      transform: { anchor: stat([0, 0]), position: keys(enter(0, [W / 2, 200]), k(0.7, [W / 2, 180])), scale: stat([100, 100]), rotation: stat(0) },
      text: { text: stat("Thanks for watching"), justify: "center" },
    }, 10),
    ...[0, 1].map((i) => shape(`slot${i + 1}`, [
      { type: "rect", size: stat([720, 405]), roundness: stat(24) },
      { type: "stroke", color: stat(ACCENT), width: stat(6) },
      { type: "fill", color: stat([1, 1, 1, 0.08]) },
    ], {
      opacity: keys(k(0.3 + i * 0.15, 0), k(0.9 + i * 0.15, 100)),
      transform: { anchor: stat([0, 0]), position: keys(enter(0.3 + i * 0.15, [W / 2 + (i ? 420 : -420), 640]), k(1 + i * 0.15, [W / 2 + (i ? 420 : -420), 580])), scale: stat([100, 100]), rotation: stat(0) },
    }, 10)),
    newLayer("bg", "solid", { solid: { color: stat(INK) } }, 10),
  ], 10),
  fields: [
    { id: "heading", label: "Heading", kind: "text", target: { layer: "heading", path: "text.text" } },
    { id: "accent", label: "Accent", kind: "color", target: { layer: "slot1", path: "shapes.1.color" } },
    { id: "accent2", label: "Accent (second slot)", kind: "color", target: { layer: "slot2", path: "shapes.1.color" } },
    { id: "background", label: "Background", kind: "color", target: { layer: "bg", path: "solid.color" } },
  ],
});

/** Call to action: a pill button pops in with a slight overshoot, a bell rings twice, then it all bows out. */
export const callToAction = (): Template => ({
  id: "call-to-action", name: "Call to action",
  comp: comp("call-to-action", "Call to action", [
    text("label", "Subscribe", 44, WHITE, {
      parent: "button", opacity: keys(k(0, 0), k(0.25, 100), k(3.6, 100), k(4, 0)),
      transform: { anchor: stat([0, 0]), position: stat([0, 15]), scale: stat([100, 100]), rotation: stat(0) },
      text: { text: stat("Subscribe"), justify: "center" },
    }),
    shape("bell", [
      { type: "ellipse", size: stat([56, 56]) },
      { type: "stroke", color: stat(WHITE), width: stat(5) },
    ], {
      parent: "button", opacity: keys(k(0, 0), k(0.25, 100), k(3.6, 100), k(4, 0)),
      transform: { anchor: stat([0, -28]), position: stat([210, -28]), scale: stat([100, 100]), rotation: keys(k(0.9, 0), k(1.05, 18), k(1.2, -14), k(1.35, 8), k(1.5, 0)) },
    }),
    shape("button", [
      { type: "rect", size: stat([520, 110]), roundness: stat(55) },
      { type: "fill", color: stat(ACCENT) },
    ], {
      opacity: keys(k(0, 0), k(0.25, 100), k(3.6, 100), k(4, 0)),
      transform: {
        anchor: stat([0, 0]), position: stat([W / 2, H - 200]), rotation: stat(0),
        scale: keys(
          { t: 0, v: [0, 0], interp: "bezier", easeOut: { speed: 0, influence: 0.2 } },
          { t: 0.45, v: [100, 100], interp: "bezier", easeIn: { speed: -150, influence: 0.6 }, easeOut: { speed: 0, influence: 0.3 } },
          k(3.6, [100, 100]), k(4, [80, 80])),
      },
    }),
  ]),
  fields: [
    { id: "label", label: "Label", kind: "text", target: { layer: "label", path: "text.text" } },
    { id: "color", label: "Button color", kind: "color", target: { layer: "button", path: "shapes.1.color" } },
    { id: "opacity", label: "Opacity", kind: "number", min: 0, max: 100, target: { layer: "button", path: "opacity" } },
    { id: "showBell", label: "Show bell", kind: "checkbox", target: { layer: "bell", path: "enabled" } },
  ],
});

/** Every built-in template, freshly built. */
export const builtinTemplates = (): Template[] => [lowerThird(), titleCard(), endCard(), callToAction()];
