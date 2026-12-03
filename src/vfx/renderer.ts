// videoFx(canvas, { source, filters }): a filter chain drawn on a canvas every frame with WebGL2, on the motion
// engine's clock (render phase; no private requestAnimationFrame). Off screen it stops; a still picture with no
// animated filter is drawn once per change; the render scale follows the device (quality "auto": it drops while frames
// run late and climbs back when they are on time). Temporal filters get their previous input frames (`hist`) or their
// own previous output (`back`); extra named inputs (a second clip, a camera, a logo) come through `inputs`.
import { onFrame, now } from "../motion/engine/clock.ts";
import { reducedMotion } from "../motion/engine/prefs.ts";
import { whenVisible, owned } from "../ui/observe.ts";
import { val, clamp } from "../core/util.ts";
import { VERTEX, fragmentFor, parseShaderLog, type ShaderError } from "./glsl.ts";
import { videoFilterDef, inertFilter, maskUniforms, onVideoFilter, uniformType, uniformValue, type FilterContext, type FilterList, type TexSource, type VideoFilter, type VideoFilterDef } from "./filter.ts";

/** Anything a frame can come from. @tr Bir karenin gelebileceği her şey. */
export type VideoSource = HTMLVideoElement | HTMLCanvasElement | HTMLImageElement | ImageBitmap | OffscreenCanvas | MediaStream
  | { readonly displayWidth: number; readonly displayHeight: number } | (() => TexSource) | null;

/** Options of videoFx(). @tr videoFx() seçenekleri. */
export interface VideoFxOptions {
  /** Where frames come from (a video, a camera stream, a canvas, an image, or a function returning one). */
  source: VideoSource | (() => VideoSource);
  /** The filter chain (plain JSON values; an accessor is re-read every frame, so it may be a signal). */
  filters?: FilterList | undefined;
  /** Named extra inputs filters read with ctx.input(name): a second clip for a transition, PiP or split screen. */
  inputs?: Record<string, VideoSource> | (() => Record<string, VideoSource>) | undefined;
  /** Render scale: "auto" (default; adapts to the device), or a fixed 0.25–1. */
  quality?: "auto" | number | (() => "auto" | number) | undefined;
  /** Longest side of the output in px (default: the source's own size, at most 1920). */
  maxSize?: number | undefined;
  /** Effect time in seconds for animated and keyframed filters (default: the motion clock, so global pause applies). */
  time?: (() => number) | undefined;
  /** Keep the drawing buffer (needed to capture the canvas into a recording; slightly slower). */
  capture?: boolean | undefined;
  /** Strength left for flashing filters 0–1 (default 1; 0.25 under reduced motion): the photosensitivity guard lowers it. */
  safe?: (() => number) | undefined;
  /** Run even while off screen (recording, export). */
  always?: boolean | undefined;
  /** After every drawn frame. */
  onDraw?: ((stats: VideoFxStats) => void) | undefined;
  /** A filter failed to compile (shader playground shows the message by its line). */
  onError?: ((type: string, errors: ShaderError[]) => void) | undefined;
}

/** Measurements of the renderer. @tr Oluşturucunun ölçümleri. */
export interface VideoFxStats { fps: number; ms: number; scale: number; drops: number; width: number; height: number; frame: number }

/** What videoFx() returns. @tr videoFx()'in döndürdüğü. */
export interface VideoFx {
  readonly canvas: HTMLCanvasElement | OffscreenCanvas;
  /** False when WebGL2 is missing (draw the plain source instead). */
  readonly ok: boolean;
  /** Draw a frame now (also when paused or off screen). */
  draw(): void;
  /** Mark the chain changed (redrawn on the next frame). */
  invalidate(): void;
  /** Read the current output scaled to w × h (RGBA bytes, top row first): scopes, analysis, thumbnails. */
  sample(w: number, h: number, out?: Uint8Array): Uint8Array | null;
  /** Compile a filter now; its errors (empty: fine). The shader playground calls it while typing. */
  check(def: VideoFilterDef): ShaderError[];
  stats(): VideoFxStats;
  /** Stop and free everything. */
  dispose(): void;
}

type GL = WebGL2RenderingContext;
interface Prog { p: WebGLProgram; loc: Map<string, WebGLUniformLocation | null> }
interface Target { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number }

const isFn = (x: unknown): x is (...a: never[]) => unknown => typeof x === "function";
const sizeOf = (s: unknown): [number, number] => {
  const x = s as { videoWidth?: number; videoHeight?: number; naturalWidth?: number; naturalHeight?: number; displayWidth?: number; displayHeight?: number; width?: number; height?: number };
  return [x.videoWidth || x.naturalWidth || x.displayWidth || x.width || 0, x.videoHeight || x.naturalHeight || x.displayHeight || x.height || 0];
};
const ready = (s: unknown): boolean => {
  if (!s) return false;
  const v = s as HTMLVideoElement;
  if (typeof v.readyState === "number" && "videoWidth" in v) return v.readyState >= 2 && v.videoWidth > 0;
  const im = s as HTMLImageElement;
  if ("complete" in im && "naturalWidth" in im) return im.complete && im.naturalWidth > 0;
  const [w, h] = sizeOf(s);
  return w > 0 && h > 0;
};
/** Does a source change by itself (a playing video, a canvas someone draws on)? Images and bitmaps do not. */
const moving = (s: unknown): boolean => {
  if (!s || typeof s !== "object") return false;
  if ("videoWidth" in s) { const v = s as HTMLVideoElement; return !v.paused && !v.ended; }
  if ("complete" in s) return false;
  if (typeof ImageBitmap !== "undefined" && s instanceof ImageBitmap) return false;
  return true;
};

/** Streams become hidden, muted, playing video elements (one per stream). */
const streamVideos = new WeakMap<MediaStream, HTMLVideoElement>();
function asFrameSource(s: VideoSource): TexSource {
  if (!s) return null;
  if (isFn(s)) return (s as () => TexSource)();
  const MS = (globalThis as { MediaStream?: typeof MediaStream }).MediaStream;
  if (MS && s instanceof MS) {
    let v = streamVideos.get(s);
    if (!v) {
      v = document.createElement("video");
      v.muted = true; v.playsInline = true; v.srcObject = s;
      void v.play().catch(() => {});
      streamVideos.set(s, v);
    }
    return v;
  }
  return s as TexSource;
}

/** Draw a filter chain on a canvas every frame. @tr Bir süzgeç zincirini her karede bir tuvale çiz. */
export function videoFx(canvas: HTMLCanvasElement | OffscreenCanvas, o: VideoFxOptions): VideoFx {
  const gl = (canvas as HTMLCanvasElement).getContext?.("webgl2", { premultipliedAlpha: false, preserveDrawingBuffer: !!o.capture, antialias: false, alpha: true }) as GL | null;
  const stats: VideoFxStats = { fps: 0, ms: 0, scale: 1, drops: 0, width: 0, height: 0, frame: 0 };
  let disposed = false, dirty = true, visible = !!o.always, stopLoop: (() => void) | null = null;
  const resolve = (): VideoSource => (isFn(o.source) ? (o.source as () => VideoSource)() : o.source);
  const fail = (type: string, e: ShaderError[]): void => o.onError?.(type, e);

  const api: VideoFx = {
    canvas, ok: !!gl,
    draw: () => { dirty = true; frame(); },
    invalidate: () => { dirty = true; },
    sample: () => null,
    check: () => [{ line: null, message: "WebGL2 is not available" }],
    stats: () => ({ ...stats }),
    dispose: () => { disposed = true; stopLoop?.(); },
  };
  if (!gl) return api;

  // ---- GL plumbing -------------------------------------------------------------------------------------------
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const shader = (type: number, code: string): WebGLShader | string => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, code); gl.compileShader(s);
    if (gl.getShaderParameter(s, gl.COMPILE_STATUS)) return s;
    const log = gl.getShaderInfoLog(s) ?? "compile error"; gl.deleteShader(s); return log;
  };
  const vert = shader(gl.VERTEX_SHADER, VERTEX) as WebGLShader;
  const programs = new Map<string, Prog | ShaderError[]>();
  const link = (fragment: string): Prog | string => {
    const f = shader(gl.FRAGMENT_SHADER, fragment);
    if (typeof f === "string") return f;
    const p = gl.createProgram()!;
    gl.attachShader(p, vert); gl.attachShader(p, f); gl.bindAttribLocation(p, 0, "a_pos"); gl.linkProgram(p);
    gl.deleteShader(f);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { const log = gl.getProgramInfoLog(p) ?? "link error"; gl.deleteProgram(p); return log; }
    return { p, loc: new Map() };
  };
  const programFor = (def: VideoFilterDef, i: number): Prog | ShaderError[] => {
    const code = def.passes?.[i]?.glsl ?? def.glsl ?? "";
    const key = `${def.type}#${i}#${code.length}#${hashStr(code)}`;
    let p = programs.get(key);
    if (!p) {
      const src = fragmentFor(def, i);
      const r = link(src.fragment);
      p = typeof r === "string" ? parseShaderLog(r, src.fragment, code) : r;
      programs.set(key, p);
      if (Array.isArray(p)) fail(def.type, p);
    }
    return p;
  };
  const copyDef: VideoFilterDef = { type: "__copy", label: "copy", group: "custom", defaults: {}, glsl: "vec4 fx(vec2 uv){ return src(uv); }" };
  const flipDef: VideoFilterDef = { type: "__out", label: "out", group: "custom", defaults: {}, glsl: "vec4 fx(vec2 uv){ return src(vec2(uv.x, uv.y)); }" };

  const newTex = (): WebGLTexture => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  // float state targets where the GPU can render to half floats (simulations keep precision), bytes otherwise
  const halfFloat = !!gl.getExtension("EXT_color_buffer_float") || !!gl.getExtension("EXT_color_buffer_half_float");
  const target = (w: number, h: number, t?: Target, float = false): Target => {
    if (t && t.w === w && t.h === h) return t;
    const tex = t?.tex ?? newTex(), fb = t?.fb ?? gl.createFramebuffer()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (float && halfFloat) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, w, h };
  };
  const free = (t: Target | undefined): void => { if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); } };

  // the source frame, ping-pong targets, per-filter history rings and feedback buffers, uploaded extra textures
  const srcTex = newTex();
  let ping: Target | undefined, pong: Target | undefined, small: Target | undefined;
  const scratch = new Map<string, Target>();
  const hist = new Map<string, Target[]>();
  const fb = new Map<string, Target>();
  const states = new Map<string, [Target, Target]>();
  const extra = new Map<string, { tex: WebGLTexture; src: unknown; frame: number }>();
  const black = newTex();
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));

  const upload = (tex: WebGLTexture, s: TexSource): boolean => {
    if (!s || !ready(s)) return false;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, s as TexImageSource); } catch { return false; }
    finally { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); }
    return true;
  };
  const textureFor = (key: string, s: TexSource): WebGLTexture => {
    if (!s) return black;
    let e = extra.get(key);
    if (!e) { e = { tex: newTex(), src: null, frame: -1 }; extra.set(key, e); }
    // images upload once; videos and canvases every frame
    const still = typeof (s as HTMLImageElement).complete === "boolean" || (typeof ImageBitmap !== "undefined" && s instanceof ImageBitmap);
    if (e.src !== s || (!still && e.frame !== stats.frame)) { if (upload(e.tex, s)) { e.src = s; e.frame = stats.frame; } }
    return e.tex;
  };

  // ---- one pass ------------------------------------------------------------------------------------------------
  const units = [gl.TEXTURE0, gl.TEXTURE1, gl.TEXTURE2, gl.TEXTURE3, gl.TEXTURE4, gl.TEXTURE5, gl.TEXTURE6, gl.TEXTURE7, gl.TEXTURE8, gl.TEXTURE9, gl.TEXTURE10, gl.TEXTURE11];
  const loc = (p: Prog, name: string): WebGLUniformLocation | null => {
    if (!p.loc.has(name)) p.loc.set(name, gl.getUniformLocation(p.p, name));
    return p.loc.get(name)!;
  };
  const setU = (p: Prog, name: string, v: number | readonly number[]): void => {
    const l = loc(p, name);
    if (!l) return;
    if (typeof v === "number") gl.uniform1f(l, v);
    else if (v.length === 2) gl.uniform2fv(l, v as number[]);
    else if (v.length === 3) gl.uniform3fv(l, v as number[]);
    else if (v.length === 4) gl.uniform4fv(l, v as number[]);
    else gl.uniform1fv(l, v as number[]);
  };
  const bindTex = (p: Prog, name: string, unit: number, t: WebGLTexture): void => {
    const l = loc(p, name);
    if (!l) return;
    gl.activeTexture(units[unit]!); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(l, unit);
  };
  const run = (p: Prog, out: Target | null, w: number, h: number, input: WebGLTexture, origin: WebGLTexture, extraTex: [string, WebGLTexture][], uni: [string, number | readonly number[]][], mix: number, time: number, safe: number): void => {
    gl.useProgram(p.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.fb : null);
    gl.viewport(0, 0, w, h);
    bindTex(p, "u_src", 0, input); bindTex(p, "u_orig", 1, origin);
    let unit = 2;
    for (const [n, t] of extraTex) bindTex(p, n, unit++, t);
    setU(p, "u_res", [w, h]); setU(p, "u_time", time); setU(p, "u_frame", stats.frame); setU(p, "u_mix", mix); setU(p, "u_safe", safe);
    for (const [n, v] of uni) setU(p, n, v);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  // ---- the frame -----------------------------------------------------------------------------------------------
  const ctxFor = (time: number, w: number, h: number, safe: number, inputs: Record<string, VideoSource>): FilterContext => ({
    time, frame: stats.frame, width: w, height: h, safe,
    input: (name) => asFrameSource(inputs[name] ?? null),
  });
  let scale = 1, ema = 16.7, base = 16.7, slowFor = 0, fastFor = 0, lastRaw = 0, lastSrc: TexSource = null;
  const quality = (): "auto" | number => val(o.quality as never) ?? "auto";
  const hasMotion = (list: readonly VideoFilter[]): boolean => list.some((f) => { const d = videoFilterDef(f.type); return !!d && !inertFilter(f, d) && !!(d.animated || d.feedback || d.history || d.state); });

  function frame(): void {
    if (disposed) return;
    const t0 = performance.now();
    const raw = asFrameSource(resolve());
    if (!raw || !ready(raw)) return;
    const [sw, sh] = sizeOf(raw);
    const q = quality(), max = o.maxSize ?? 1920;
    const fit = Math.min(1, max / Math.max(sw, sh));
    const sc = typeof q === "number" ? clamp(q, 0.1, 1) : scale;
    const w = Math.max(2, Math.round(sw * fit * sc)), h = Math.max(2, Math.round(sh * fit * sc));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    stats.width = w; stats.height = h; stats.scale = sc;
    if (!upload(srcTex, raw)) return;
    ping = target(w, h, ping); pong = target(w, h, pong);

    const list = (val(o.filters as never) as readonly VideoFilter[] | undefined) ?? [];
    const inputs = (isFn(o.inputs) ? o.inputs() : o.inputs) ?? {};
    const time = o.time ? o.time() : now() / 1000;
    const safeBase = o.safe ? o.safe() : 1;
    const ctx = ctxFor(time, w, h, safeBase, inputs);
    let cur = srcTex, flip = false;
    const live = list.filter((f) => !inertFilter(f));
    for (let k = 0; k < live.length; k++) {
      const f = live[k]!, def = videoFilterDef(f.type)!;
      const id = f.id ?? `${k}:${f.type}`;
      const reduced = reducedMotion() ? 0.25 : 1;
      const safe = def.flashes ? Math.min(safeBase, reduced) : 1;
      let p = { ...def.defaults, ...f.params } as Record<string, unknown>;
      if (safe < 1 && def.soften) p = def.soften(p as never, safe) as Record<string, unknown>;
      const uni: [string, number | readonly number[]][] = [];
      for (const [key, v] of Object.entries(p)) {
        const spec = def.params?.[key as never];
        if (uniformType(spec, v)) uni.push([`p_${key}`, uniformValue(spec, v)]);
      }
      if (def.uniforms) for (const [n, v] of Object.entries(def.uniforms.set(p as never, ctx))) uni.push([n, v]);
      const tex: [string, WebGLTexture][] = [];
      for (const [n, get] of Object.entries(def.textures ?? {})) tex.push([`t_${n}`, textureFor(`${id}:${n}`, get(p as never, ctx))]);
      // history: the ring of this filter's previous inputs (newest first)
      const hn = Math.min(4, def.history ?? 0);
      let ring = hist.get(id);
      if (hn) {
        if (!ring) { ring = []; hist.set(id, ring); }
        while (ring.length < hn) ring.push(target(w, h));
        for (let i = 0; i < hn; i++) { ring[i] = target(w, h, ring[i]); tex.push([`u_hist${i}`, ring[i]!.tex]); }
      }
      if (def.feedback) { const b = target(w, h, fb.get(id)); fb.set(id, b); tex.push(["u_back", b.tex]); }
      // state: a persistent pair of (half-float) targets; "state" passes write the next one and the pair swaps
      let st = states.get(id);
      if (def.state) {
        const ss = def.state.scale ?? 1, sw2 = Math.max(2, Math.round(w * ss)), sh2 = Math.max(2, Math.round(h * ss));
        st = [target(sw2, sh2, st?.[0], true), target(sw2, sh2, st?.[1], true)];
        states.set(id, st);
      }
      const stateAt = tex.length;
      if (st) tex.push(["u_state", st[0].tex]);
      // a local filter: its mask's uniforms (and the mask input's texture)
      uni.push(...maskUniforms(f.mask));
      if (f.mask?.shape === "texture") tex.push(["u_mtex", textureFor(`${id}:mask`, ctx.input(f.mask.input ?? "mask"))]);
      const passes = def.passes?.length ?? 1;
      let input = cur;
      for (let i = 0; i < passes; i++) {
        const prog = programFor(def, i);
        if (Array.isArray(prog)) { input = cur; break; }
        const pass = def.passes?.[i];
        const last = i === passes - 1;
        const ps = pass?.scale ?? 1;
        if (pass?.target === "state" && st) {
          run(prog, st[1], st[1].w, st[1].h, input, cur, tex, uni, 1, time, safe);
          st.reverse();
          tex[stateAt] = ["u_state", st[0].tex];
          continue;
        }
        const out = last ? (flip ? pong : ping)! : (scratch.set(`${id}:${i}`, target(Math.max(2, Math.round(w * ps)), Math.max(2, Math.round(h * ps)), scratch.get(`${id}:${i}`))), scratch.get(`${id}:${i}`)!);
        run(prog, out, out.w, out.h, input, cur, tex, uni, last ? clamp(f.mix ?? 1, 0, 1) : 1, time, safe);
        input = out.tex;
      }
      if (input !== cur) {
        // keep what temporal filters need for the next frame
        if (ring && hn) {
          const oldest = ring.pop()!; ring.unshift(oldest);
          blit(cur, oldest, w, h);
        }
        if (def.feedback) blit(input, fb.get(id)!, w, h);
        cur = input; flip = !flip;
      }
    }
    // to the screen
    const out = programFor(flipDef, 0) as Prog;
    run(out, null, w, h, cur, cur, [], [], 1, time, 1);
    stats.frame++;
    stats.ms = performance.now() - t0;
    dirty = false;
    o.onDraw?.(stats);
  }
  const copyProg = (): Prog => programFor(copyDef, 0) as Prog;
  function blit(from: WebGLTexture, to: Target, w: number, h: number): void { run(copyProg(), to, w, h, from, from, [], [], 1, 0, 1); }

  api.sample = (sw, sh, out) => {
    if (!ping) return null;
    small = target(sw, sh, small);
    // the canvas (drawn this frame) scaled down to sw × sh
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, small.fb);
    gl.blitFramebuffer(0, 0, canvas.width, canvas.height, 0, 0, sw, sh, gl.COLOR_BUFFER_BIT, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, small.fb);
    const buf = out && out.length >= sw * sh * 4 ? out : new Uint8Array(sw * sh * 4);
    gl.readPixels(0, 0, sw, sh, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    // rows come bottom first: flip in place
    const row = sw * 4, tmp = new Uint8Array(row);
    for (let y = 0; y < sh >> 1; y++) { const a = y * row, b = (sh - 1 - y) * row; tmp.set(buf.subarray(a, a + row)); buf.copyWithin(a, b, b + row); buf.set(tmp, b); }
    return buf;
  };
  api.check = (def) => {
    const errs: ShaderError[] = [];
    for (let i = 0; i < (def.passes?.length ?? 1); i++) {
      const src = fragmentFor(def, i), r = link(src.fragment);
      if (typeof r === "string") errs.push(...parseShaderLog(r, src.fragment, def.passes?.[i]?.glsl ?? def.glsl ?? ""));
      else gl.deleteProgram(r.p);
    }
    return errs;
  };

  // ---- the loop on the engine's clock ---------------------------------------------------------------------------
  const tick = (_t: number, raw: number): void => {
    if (disposed) return;
    lastRaw = raw;
    const list = (val(o.filters as never) as readonly VideoFilter[] | undefined) ?? [];
    const src = asFrameSource(resolve());
    const inputs = (isFn(o.inputs) ? o.inputs() : o.inputs) ?? {};
    // a function source handing back a new frame (reverse / boomerang bitmaps) counts as moving
    const fresh = src !== lastSrc;
    lastSrc = src;
    const live = dirty || fresh || moving(src) || hasMotion(list) || Object.values(inputs).some((s) => moving(asFrameSource(s)));
    if (!live) return;
    frame();
    // adaptive quality: frames clearly later than the steadiest rate seen lately (the display's refresh, or the
    // browser's throttle in a background pane) lower the scale; on-time ones raise it again
    if (quality() === "auto" && lastRaw > 0 && lastRaw < 250) {
      ema = ema * 0.9 + lastRaw * 0.1;
      base = Math.min(base * 1.002 + 0.01, lastRaw);
      const late = ema > base * 1.45 + 2;
      if (lastRaw > base * 1.8 + 4) stats.drops++;
      if (late) { slowFor += lastRaw; fastFor = 0; } else { fastFor += lastRaw; slowFor = 0; }
      if (slowFor > 600 && scale > 0.4) { scale = Math.max(0.4, scale * 0.85); slowFor = 0; dirty = true; }
      if (fastFor > 3000 && scale < 1) { scale = Math.min(1, scale / 0.85); fastFor = 0; dirty = true; }
      stats.fps = 1000 / ema;
    }
  };
  const start = (): void => { if (!stopLoop && !disposed) { stopLoop = onFrame(tick, { phase: "render", essential: true }); } };
  const stop = (): void => { stopLoop?.(); stopLoop = null; };
  const stopListen = onVideoFilter(() => { dirty = true; });
  if (o.always) start();
  else if ((canvas as HTMLCanvasElement).isConnected !== undefined) {
    whenVisible(canvas as HTMLCanvasElement, (v) => { visible = v; if (v) { dirty = true; start(); } else stop(); });
  } else start();
  void visible;
  api.dispose = () => {
    if (disposed) return;
    disposed = true; stop(); stopListen();
    for (const t of [ping, pong, small, ...scratch.values(), ...fb.values(), ...[...hist.values()].flat(), ...[...states.values()].flat()]) free(t);
    for (const e of extra.values()) gl.deleteTexture(e.tex);
    for (const p of programs.values()) if (!Array.isArray(p)) gl.deleteProgram(p.p);
    gl.deleteTexture(srcTex); gl.deleteTexture(black); gl.deleteBuffer(quad); gl.deleteVertexArray(vao);
  };
  owned(api.dispose);
  return api;
}

function hashStr(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
