// AudioWorklet processors without a separate file: the processor's code is built from plain functions (their source
// text), loaded once per AudioContext from a blob: URL (CSP: script-src blob:). The DSP functions stay ordinary
// functions, so node tests run the same code the worklet runs (reference-sound tests).
//   const node = await workletNode(ctx, "m-gate", { gateDsp }, `class extends AudioWorkletProcessor { … }`, opts)
// Rules for a DSP function: self-contained (no outer variables), plain JS (no TypeScript after compile is fine).

/** DSP functions by the name the processor class calls them. */
export type Helpers = Readonly<Record<string, (...a: never[]) => unknown>>;

const loaded = new WeakMap<BaseAudioContext, Map<string, Promise<void>>>();

/** Source of a processor module: the helper functions, then `registerProcessor(name, <class expression>)`. */
export function processorSource(name: string, helpers: Helpers, klass: string): string {
  // names come from the object's keys: minified function names would not match the class's calls
  const fns = Object.entries(helpers).map(([n, f]) => `const ${n} = (${String(f)});`).join("\n");
  return `${fns}\nregisterProcessor(${JSON.stringify(name)}, ${klass});`;
}

/** Load a processor once per context. @tr Bir işlemciyi bağlam başına bir kez yükle. */
export function loadProcessor(ctx: BaseAudioContext, name: string, source: () => string): Promise<void> {
  let m = loaded.get(ctx);
  if (!m) { m = new Map(); loaded.set(ctx, m); }
  let p = m.get(name);
  if (!p) {
    const wl = (ctx as AudioContext).audioWorklet;
    if (!wl) return Promise.reject(new Error("AudioWorklet is not available"));
    const url = URL.createObjectURL(new Blob([source()], { type: "text/javascript" }));
    p = wl.addModule(url).finally(() => URL.revokeObjectURL(url));
    m.set(name, p);
  }
  return p;
}

/** Make a worklet node of a processor (loading it first). @tr Bir işlemcinin worklet düğümünü yap (önce yükleyerek). */
export async function workletNode(ctx: BaseAudioContext, name: string, helpers: Helpers, klass: string, opts?: AudioWorkletNodeOptions): Promise<AudioWorkletNode> {
  await loadProcessor(ctx, name, () => processorSource(name, helpers, klass));
  return new AudioWorkletNode(ctx, name, opts);
}
