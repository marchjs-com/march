// effectChain(ctx, { input, output }): a list of effects between two nodes, kept in step with a JSON list. Each effect
// sits in a slot with its own dry / wet gains, so bypass (on: false), mix and reorder never rebuild the graph; a
// changed type rebuilds only that slot; an effect still loading (a worklet) passes the sound through until it is ready.
// Wiring changes fade the output out and in over a few ms (no clicks).
import { effect, onCleanup, getOwner } from "../core/reactive.ts";
import { val, clamp } from "../core/util.ts";
import { audioEffectDef, ensureAudioEffects, glide, type AudioEffect, type EffectList, type EffectNode } from "./effect.ts";

/** What effectChain() returns. @tr effectChain()'in döndürdüğü. */
export interface EffectChain {
  /** Sound goes in here (or the `input` you gave). */
  readonly input: AudioNode;
  /** And comes out here (or the `output` you gave). */
  readonly output: AudioNode;
  /** Replace the list (same ids keep their running effect). */
  set(list: readonly AudioEffect[]): Promise<void>;
  /** The running effect of a step (meters, readings), once built. */
  node(id: string): EffectNode | undefined;
  /** Gain reduction of a step in dB (0 when it has none). */
  reduction(id: string): number;
  /** Seconds of tail the chain keeps after its input stops. */
  tail(): number;
  /** Disconnect everything (the input and output nodes you gave stay). */
  dispose(): void;
}

interface Slot { id: string; type: string; inp: GainNode; dry: GainNode; wet: GainNode; out: GainNode; node?: EffectNode | undefined; build: number; params: Record<string, unknown> }

const idOf = (f: AudioEffect, i: number): string => f.id ?? `${i}:${f.type}`;

/** Effects between two nodes, kept in step with a list (an accessor is followed). @tr İki düğüm arasında, bir listeyle eş tutulan efektler. */
export function effectChain(ctx: BaseAudioContext, o: { input?: AudioNode | undefined; output?: AudioNode | undefined; effects?: EffectList | undefined; ramp?: number | undefined } = {}): EffectChain {
  const input = o.input ?? ctx.createGain();
  const output = o.output ?? ctx.createGain();
  const fade = ctx.createGain();
  fade.connect(output);
  const slots = new Map<string, Slot>();
  let order: string[] = [];
  let disposed = false, gen = 0;
  const ramp = o.ramp ?? 0.02;

  const wire = (): void => {
    try { input.disconnect(); } catch { /* not connected */ }
    for (const s of slots.values()) { try { s.out.disconnect(); } catch { /* idle */ } }
    let prev: AudioNode = input;
    for (const id of order) { const s = slots.get(id)!; prev.connect(s.inp); prev = s.out; }
    prev.connect(fade);
  };
  const rewire = (): void => {
    // a short dip around the change: no click when nodes swap
    const t = ctx.currentTime;
    fade.gain.cancelScheduledValues(t);
    fade.gain.setTargetAtTime(0, t, 0.004);
    const swap = (): void => { if (disposed) return; wire(); fade.gain.cancelScheduledValues(ctx.currentTime); fade.gain.setTargetAtTime(1, ctx.currentTime, 0.006); };
    if ((ctx as AudioContext).state === "running" && typeof setTimeout === "function" && !("startRendering" in ctx)) setTimeout(swap, 18); else swap();
  };
  const levels = (s: Slot, f: AudioEffect, r: number): void => {
    const def = audioEffectDef(f.type);
    const off = f.on === false || !s.node || (def?.identity?.({ ...def.defaults, ...f.params } as never) ?? false);
    const m = off ? 0 : clamp(f.mix ?? def?.mix ?? 1, 0, 1);
    glide(s.wet.gain, m, ctx, r);
    glide(s.dry.gain, 1 - m, ctx, r);
  };
  const build = async (s: Slot, f: AudioEffect): Promise<void> => {
    const def = audioEffectDef(f.type);
    if (!def) return;
    const mine = ++s.build;
    const node = await def.create(ctx, { ...def.defaults, ...f.params } as never);
    if (disposed || mine !== s.build || !slots.has(s.id)) { node.dispose(); return; }
    s.node?.dispose();
    s.node = node;
    s.inp.connect(node.input);
    node.output.connect(s.wet);
  };
  const slot = (id: string, type: string): Slot => {
    const inp = ctx.createGain(), dry = ctx.createGain(), wet = ctx.createGain(), out = ctx.createGain();
    dry.gain.value = 1; wet.gain.value = 0;
    inp.connect(dry); dry.connect(out); wet.connect(out);
    return { id, type, inp, dry, wet, out, build: 0, params: {} };
  };
  const drop = (s: Slot): void => {
    s.build++;
    s.node?.dispose();
    for (const n of [s.inp, s.dry, s.wet, s.out]) { try { n.disconnect(); } catch { /* idle */ } }
  };

  async function set(list: readonly AudioEffect[]): Promise<void> {
    if (disposed) return;
    const mine = ++gen;
    await ensureAudioEffects(list);
    if (disposed || mine !== gen) return;
    const next = list.map(idOf);
    const keep = new Set(next);
    let changed = next.length !== order.length || next.some((id, i) => id !== order[i]);
    for (const [id, s] of slots) if (!keep.has(id)) { drop(s); slots.delete(id); changed = true; }
    const builds: Promise<void>[] = [];
    list.forEach((f, i) => {
      const id = next[i]!;
      let s = slots.get(id);
      if (s && s.type !== f.type) { drop(s); slots.delete(id); s = undefined; changed = true; }
      if (!s) {
        s = slot(id, f.type); slots.set(id, s); changed = true;
        const ss = s;
        builds.push(build(ss, f).then(() => { if (slots.get(id) === ss) levels(ss, currentOf(id) ?? f, ramp); }));
      } else if (s.node && s.params !== f.params) {
        const def = audioEffectDef(f.type)!;
        s.node.set({ ...def.defaults, ...f.params } as never, ramp);
      }
      s.params = f.params as Record<string, unknown>;
      levels(s, f, ramp);
    });
    latest = list;
    if (changed) { order = next; rewire(); }
    await Promise.all(builds);
  }
  let latest: readonly AudioEffect[] = [];
  const currentOf = (id: string): AudioEffect | undefined => latest.find((f, i) => idOf(f, i) === id);

  wire();
  const api: EffectChain = {
    input, output, set,
    node: (id) => slots.get(id)?.node,
    reduction: (id) => slots.get(id)?.node?.reduction?.() ?? 0,
    tail: () => latest.reduce((t, f) => { const d = audioEffectDef(f.type); return f.on === false || !d?.tail ? t : t + d.tail({ ...d.defaults, ...f.params } as never); }, 0),
    dispose: () => {
      if (disposed) return;
      disposed = true;
      for (const s of slots.values()) drop(s);
      slots.clear();
      try { input.disconnect(); } catch { /* idle */ }
      try { fade.disconnect(); } catch { /* idle */ }
      if (!o.input) { /* own input: nothing else holds it */ }
    },
  };
  if (o.effects !== undefined) {
    if (typeof o.effects === "function" && getOwner()) effect(() => { void set(val(o.effects) as readonly AudioEffect[]); });
    else void set(val(o.effects) as readonly AudioEffect[]);
  }
  if (getOwner()) onCleanup(api.dispose);
  return api;
}
