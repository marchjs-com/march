// Video360 (march/components/video/video-360, its own entry: WebGL): a 360° equirectangular video (or still) to look
// around in. Drag to look, wheel / pinch to zoom (field of view 30–100°), arrows and + / − on the keyboard; an optional
// slow auto-rotation stops at the first touch. The view is drawn by one fragment shader on a full-screen quad (the
// sphere is looked up per pixel), through the motion engine's `webgl` target: one-off redraws on the next frame, the
// video's frames on the shared clock while it plays (no own requestAnimationFrame). The device's motion is used only
// after a tap on the gyro button (and its permission prompt), never by itself. Without WebGL: the poster and a note.
//   READ prop src, poster, image, yaw, pitch, fov, autoRotate, controls, keyboard, gyro, autoplay, muted, labels, motion
//   WRITE yaw, pitch, fov
//   RENDER canvas (WebGL: equirect lookup)   ANIMATE [webgl target, onFrame / nextFrame, animateValue for the reset]
//   DRAG look, pinch zoom [draggable]   ON wheel zoom   ON key Arrows|+|-|Home|Space|k
//   OBSERVE size [observeSize]   LISTEN deviceorientation (after a tap only) [on(window)]
//   COMPOSE IconButton (play, mute, reset, compass, gyro), Spinner (loading), Picture (fallback poster)
//   ROLE application   ARIA roledescription, label, live   RESPECT reduced-motion (no auto-rotation) [still()]
//   TRANSLATE text
import "./video-360.css";
import { h } from "../../../dom/h.ts";
import { signal, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, clamp, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { on, type Handler } from "../../../core/util.ts";
import { observeSize, owned } from "../../../ui/observe.ts";
import { model } from "../../../forms/util.ts";
import { draggable } from "../../../behaviors/drag/index.ts";
import { onFrame, nextFrame } from "../../../motion/engine/clock.ts";
import { webgl, type WebGLTarget } from "../../../motion/engine/canvas.ts";
import { animateValue } from "../../../motion/engine/value.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play as playGlyph } from "../../../icons/glyphs/play.ts";
import { pause as pauseGlyph } from "../../../icons/glyphs/pause.ts";
import { rotateCcw } from "../../../icons/glyphs/rotateCcw.ts";
import { compass as compassGlyph } from "../../../icons/glyphs/compass.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import { Picture } from "../../media/picture/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Own texts. @tr Kendi metinlerin. */
export interface Video360Labels {
  viewer?: string; play?: string; pause?: string; mute?: string; unmute?: string; reset?: string; gyro?: string; gyroOff?: string;
  loading?: string; noWebgl?: string;
  /** The compass button's name for a yaw in degrees (0 = forward). @tr Pusula düğmesinin adı (derece; 0 = ileri). */
  compass?: (yaw: number) => string;
}

export interface Video360Props {
  /** Equirectangular video URL (2:1). @tr Eşdikdörtgen video adresi (2:1). */
  src?: MaybeFn<string | undefined>;
  /** Equirectangular still instead of a video. @tr Video yerine eşdikdörtgen görsel. */
  image?: MaybeFn<string | undefined>;
  /** Picture while loading and without WebGL. @tr Yüklenirken ve WebGL yokken görünen resim. */
  poster?: MaybeFn<string | undefined>;
  /** Looking direction left / right in degrees (bind:yaw; 0 = the middle of the picture). @tr Sağa / sola bakış yönü, derece (bind:yaw; 0 = resmin ortası). */
  yaw?: MaybeFn<number | undefined>;
  /** Writes yaw back (bind:yaw). @tr Yaw'ı geri yazar (bind:yaw). */
  setYaw?: ((v: number) => void) | undefined;
  /** Looking up / down in degrees, −85…85 (bind:pitch). @tr Yukarı / aşağı bakış, derece, −85…85 (bind:pitch). */
  pitch?: MaybeFn<number | undefined>;
  /** Writes pitch back (bind:pitch). @tr Pitch'i geri yazar (bind:pitch). */
  setPitch?: ((v: number) => void) | undefined;
  /** Field of view in degrees, 30–100 (bind:fov; default 75): wheel, pinch, + / −. @tr Görüş alanı, derece, 30–100 (bind:fov; varsayılan 75): tekerlek, kıstırma, + / −. */
  fov?: MaybeFn<number | undefined>;
  /** Writes fov back (bind:fov). @tr Görüş alanını geri yazar (bind:fov). */
  setFov?: ((v: number) => void) | undefined;
  /** Turns by itself at this many degrees per second until the first touch (0: off, default). Off under reduced motion. @tr İlk dokunuşa dek saniyede bu kadar derece kendiliğinden döner (0: kapalı, varsayılan). Azaltılmış harekette kapalı. */
  autoRotate?: MaybeFn<number | undefined>;
  /** The control bar (play / pause, sound, reset view, compass, gyro). Default true. @tr Denetim çubuğu (oynat / duraklat, ses, görünümü sıfırla, pusula, jiroskop). Varsayılan true. */
  controls?: boolean | undefined;
  /** The compass that shows the yaw (a press faces forward). Default true. @tr Yaw'ı gösteren pusula (basınca ileri döner). Varsayılan true. */
  compass?: boolean | undefined;
  /** Arrows look, + / − zoom, Home resets, Space plays. Default true. @tr Oklar bakar, + / − yakınlaştırır, Home sıfırlar, Boşluk oynatır. Varsayılan true. */
  keyboard?: boolean | undefined;
  /** A button that looks with the device's motion (asked for only on that tap). Default false. @tr Cihazın hareketiyle bakan düğme (yalnız o dokunuşta izin istenir). Varsayılan false. */
  gyro?: boolean | undefined;
  /** Start playing (muted) when shown; not under reduced motion. Default false. @tr Görününce (sessiz) oynamaya başla; azaltılmış harekette değil. Varsayılan false. */
  autoplay?: boolean | undefined;
  /** Start muted (default true). @tr Sessiz başla (varsayılan true). */
  muted?: boolean | undefined;
  /** Loop the video (default true). @tr Videoyu döngüde oynat (varsayılan true). */
  loop?: boolean | undefined;
  /** Called while the view changes. @tr Görünüm değişirken çağrılır. */
  onViewChange?: Handler<[view: { yaw: number; pitch: number; fov: number }]> | undefined;
  /** "smooth" (default: the animated reset, the auto-rotation) or false (no movement). @tr "smooth" (varsayılan: hareketli sıfırlama, kendiliğinden dönme) ya da false (hareketsiz). */
  motion?: MaybeFn<"smooth" | false | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: Video360Labels | undefined;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

type GL = WebGLRenderingContext;
const VERT = "attribute vec2 aPos;varying vec2 vUv;void main(){vUv=aPos*0.5+0.5;gl_Position=vec4(aPos,0.0,1.0);}";
// a ray per pixel from the field of view, turned by pitch then yaw, looked up on the equirectangular picture
const FRAG = `precision mediump float;
uniform sampler2D uTex;uniform float uYaw;uniform float uPitch;uniform float uFov;uniform float uAspect;varying vec2 vUv;
const float PI=3.14159265;
void main(){
  vec2 p=vUv*2.0-1.0;float f=tan(uFov*0.5);
  vec3 d=normalize(vec3(p.x*f*uAspect,p.y*f,-1.0));
  float cp=cos(uPitch),sp=sin(uPitch);d=vec3(d.x,d.y*cp-d.z*sp,d.y*sp+d.z*cp);
  float cy=cos(uYaw),sy=sin(uYaw);d=vec3(d.x*cy-d.z*sy,d.y,d.x*sy+d.z*cy);
  float lon=atan(d.x,-d.z);float lat=asin(clamp(d.y,-1.0,1.0));
  gl_FragColor=texture2D(uTex,vec2(lon/(2.0*PI)+0.5,0.5-lat/PI));
}`;
const RAD = Math.PI / 180;
/** Yaw kept in −180…180. */
const wrap = (d: number): number => { const x = ((((d + 180) % 360) + 360) % 360) - 180; return x === -180 ? 180 : x; };

/** The program, the quad and the texture; null when WebGL (or a shader) is missing. */
function setupGL(canvas: HTMLCanvasElement): { gl: GL; program: WebGLProgram; tex: WebGLTexture } | null {
  const gl = (typeof canvas.getContext === "function" ? canvas.getContext("webgl", { alpha: false, antialias: false, premultipliedAlpha: false }) : null) as GL | null;
  if (!gl) return null;
  const shader = (type: number, src: string): WebGLShader | null => {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, src); gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = shader(gl.VERTEX_SHADER, VERT), fs = shader(gl.FRAGMENT_SHADER, FRAG), program = gl.createProgram();
  if (!vs || !fs || !program) return null;
  gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, "aPos");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  // any size (no power of two): no mipmaps, clamped edges
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0]));
  return { gl, program, tex };
}

/** `<Video360 src="/pano.mp4" poster="/pano.jpg" bind:yaw={$yaw} autoRotate={4} gyro />` */
export function Video360(props: Video360Props): Element {
  const [yaw, writeYaw] = model<number>(props, 0, "yaw");
  const [pitch, writePitch] = model<number>(props, 0, "pitch");
  const [fov, writeFov] = model<number>(props, 75, "fov");
  const L = (): Video360Labels => props.labels ?? {};
  const isVideo = (): boolean => !val(props.image) && !!val(props.src);
  const ready = signal(false), failed = signal(false), playing = signal(false), muted = signal(props.muted !== false);
  const touched = signal(false), gyroOn = signal(false);
  const emit = (): void => { props.onViewChange?.({ yaw: untrack(yaw), pitch: untrack(pitch), fov: untrack(fov) }); };
  const setYaw = (v: number): void => { writeYaw(wrap(v)); emit(); };
  const setPitch = (v: number): void => { writePitch(clamp(v, -85, 85)); emit(); };
  const setFov = (v: number): void => { writeFov(clamp(v, 30, 100)); emit(); };
  const interact = (): void => { if (!untrack(touched)) touched.set(true); reset?.cancel(); };

  const canvas = h("canvas", { class: "m-v360-canvas", "aria-hidden": "true" }) as HTMLCanvasElement;
  const video = h("video", {
    class: "m-v360-video", src: () => (isVideo() ? val(props.src) : null), poster: () => val(props.poster) ?? null, muted, playsinline: true,
    loop: props.loop !== false, preload: "auto", crossorigin: "anonymous", "aria-hidden": "true", tabindex: "-1",
  }) as HTMLVideoElement;

  // WebGL: a target of the engine's webgl driver (its fields are the uniforms); drawn on the next frame when the view
  // changes, every frame while the video plays
  const g = setupGL(canvas);
  if (!g) failed.set(true);
  const target: WebGLTarget<{ uYaw: number; uPitch: number; uFov: number; uAspect: number }> | null = g
    ? webgl(g.gl, g.program, { state: { uYaw: 0, uPitch: 0, uFov: 75 * RAD, uAspect: 1 }, draw: (gl) => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }) : null;
  const upload = (src: TexImageSource): void => {
    if (!g) return;
    try { g.gl.bindTexture(g.gl.TEXTURE_2D, g.tex); g.gl.texImage2D(g.gl.TEXTURE_2D, 0, g.gl.RGB, g.gl.RGB, g.gl.UNSIGNED_BYTE, src); }
    catch { failed.set(true); } // a picture from another origin without CORS cannot be drawn
  };
  const draw = (): void => {
    if (!target) return;
    const s = target.state;
    s.uYaw = untrack(yaw) * RAD; s.uPitch = untrack(pitch) * RAD; s.uFov = untrack(fov) * RAD;
    target.draw();
  };
  let queued: (() => void) | null = null;
  const redraw = (): void => { if (queued || !target) return; queued = nextFrame(() => { queued = null; draw(); }, "render"); };
  owned(() => queued?.());
  effect(() => { yaw(); pitch(); fov(); ready(); redraw(); });

  // the picture: a still is uploaded once; a video's frames while it plays (essential: content, not decoration)
  effect(() => {
    const img = val(props.image);
    if (!img || !g || typeof Image !== "function") return;
    untrack(() => ready.set(false));
    const im = new Image();
    im.crossOrigin = "anonymous"; im.decoding = "async";
    im.onload = () => { upload(im); ready.set(true); };
    im.onerror = () => failed.set(true);
    im.src = img;
  });
  on(video, "loadeddata", () => { upload(video); ready.set(true); });
  on(video, "play", () => playing.set(true));
  on(video, "pause", () => playing.set(false));
  on(video, "error", () => { if (isVideo()) failed.set(true); });
  effect(() => {
    if (!playing() || !g) return;
    const stop = onFrame(() => { if (video.readyState >= 2) { upload(video); draw(); } }, { phase: "render", essential: true });
    onCleanup(stop);
  });
  const toggle = (): void => {
    if (!isVideo()) return;
    if (untrack(playing)) { if (typeof video.pause === "function") video.pause(); return; }
    const p = typeof video.play === "function" ? video.play() : undefined;
    p?.catch?.(() => { if (!video.muted) { muted.set(true); void video.play().catch(() => {}); } });
  };
  if (props.autoplay && !still(props.motion)) queueMicrotask(toggle);

  // turning by itself until the first touch (the shared clock: "pause all" and reduced motion stop it)
  effect(() => {
    const speed = val(props.autoRotate) ?? 0;
    if (!speed || touched() || gyroOn() || still(props.motion)) return;
    onCleanup(onFrame((_t, dt) => setYaw(untrack(yaw) + (speed * dt) / 1000)));
  });

  // the reset: back to forward, level and 75° (animated on the engine unless motion is off)
  let reset: { cancel(): void } | null = null;
  const home = (what: "all" | "yaw" = "all"): void => {
    interact();
    const y0 = untrack(yaw), p0 = untrack(pitch), f0 = untrack(fov), all = what === "all";
    const apply = (k: number): void => { setYaw(y0 * (1 - k)); if (all) { setPitch(p0 * (1 - k)); setFov(f0 + (75 - f0) * k); } };
    if (still(props.motion)) { apply(1); return; }
    reset = animateValue(0, 1, { duration: 600, easing: "expo", onUpdate: apply });
  };

  // look: drag (one finger), pinch (two), wheel; the drag behavior owns every pointer session
  const pts = new Map<number, [number, number]>();
  let from = { yaw: 0, pitch: 0 }, pinch: { d: number; fov: number } | null = null;
  const spread = (): number => { const [a, b] = [...pts.values()]; return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0; };
  let surface!: HTMLElement;
  const look = (el: HTMLElement): void => {
    surface = el;
    owned(draggable(el, {
      threshold: 3, ignore: "button, a, input",
      onPress: (e) => {
        interact();
        pts.set(e.pointerId, [e.clientX, e.clientY]);
        if (pts.size === 2) pinch = { d: spread() || 1, fov: untrack(fov) };
        from = { yaw: untrack(yaw), pitch: untrack(pitch) };
      },
      onMove: (p) => {
        const id = p.event?.pointerId;
        if (id != null) pts.set(id, [p.clientX, p.clientY]);
        if (pinch && pts.size >= 2) { setFov((pinch.fov * pinch.d) / (spread() || 1)); return; }
        if (pinch) return;
        const per = untrack(fov) / Math.max(1, el.clientHeight || 1);
        setYaw(from.yaw - p.dx * per); setPitch(from.pitch + p.dy * per);
      },
      onClick: () => toggle(),
    }));
    const lift = (e: PointerEvent): void => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (pts.size === 1) from = { yaw: untrack(yaw), pitch: untrack(pitch) }; };
    on(el, "pointerup", lift); on(el, "pointercancel", lift);
  };
  const wheel = (e: WheelEvent): void => { e.preventDefault(); interact(); setFov(untrack(fov) + e.deltaY * 0.05); };
  const key = (e: KeyboardEvent): void => {
    if (props.keyboard === false || (e.target as Element).closest("button")) return;
    const step = e.shiftKey ? 15 : 5;
    const k = e.key;
    const act: Record<string, () => void> = {
      ArrowLeft: () => setYaw(untrack(yaw) - step), ArrowRight: () => setYaw(untrack(yaw) + step),
      ArrowUp: () => setPitch(untrack(pitch) + step), ArrowDown: () => setPitch(untrack(pitch) - step),
      "+": () => setFov(untrack(fov) - step), "=": () => setFov(untrack(fov) - step), "-": () => setFov(untrack(fov) + step), _: () => setFov(untrack(fov) + step),
      Home: () => home(), " ": toggle, k: toggle,
    };
    const fn = act[k];
    if (!fn) return;
    e.preventDefault(); interact(); fn();
  };

  // size: the drawing buffer follows the box (device pixels, at most 2×)
  const resize = (w: number, hh: number): void => {
    if (!g || !target || !w || !hh) return;
    const r = Math.min(2, globalThis.devicePixelRatio || 1);
    canvas.width = Math.round(w * r); canvas.height = Math.round(hh * r);
    g.gl.viewport(0, 0, canvas.width, canvas.height);
    target.state.uAspect = w / hh;
    redraw();
  };

  // the device's motion: only after a tap on the gyro button (and the permission it asks for), never by itself
  let offGyro: (() => void) | null = null, base: number | null = null;
  owned(() => offGyro?.());
  const DOE = (globalThis as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
  const gyro = async (): Promise<void> => {
    if (untrack(gyroOn)) { offGyro?.(); offGyro = null; gyroOn.set(false); return; }
    if (typeof DOE?.requestPermission === "function") { try { if ((await DOE.requestPermission()) !== "granted") return; } catch { return; } }
    interact(); base = null; gyroOn.set(true);
    offGyro = on(globalThis as unknown as EventTarget, "deviceorientation", (e: DeviceOrientationEvent) => {
      if (e.alpha == null || e.beta == null) return;
      if (base == null) base = untrack(yaw) + e.alpha;
      setYaw(base - e.alpha); setPitch(e.beta - 90);
    });
  };

  const btn = (cls: string, icon: unknown, label: () => string, onClick: () => void, pressed?: () => boolean): unknown =>
    h(IconButton, { class: cx("m-v360-btn", cls), inverse: true, shape: "round", size: "sm", title: false, icon, label, onClick, ...(pressed ? { pressed } : {}) });
  const needle = h("svg", { viewBox: "0 0 24 24", class: "m-svg m-v360-needle", "aria-hidden": "true", style: () => ({ transform: `rotate(${-yaw()}deg)` }) },
    h("circle", { cx: "12", cy: "12", r: "10", fill: "none", stroke: "currentColor", "stroke-width": "1.5", opacity: ".5" }),
    h("path", { d: "M12 4l3 8h-6z", fill: "currentColor", class: "m-v360-north" }), h("path", { d: "M12 20l-3-8h6z", fill: "currentColor", opacity: ".45" }));
  const speaker = (): Element => h("svg", { viewBox: "0 0 24 24", class: "m-svg", "aria-hidden": "true", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" },
    h("path", { d: "M4 9.5h3.5L12 5.5v13l-4.5-4H4z", fill: "currentColor" }),
    () => (muted() ? h("path", { d: "M16 9.5l5 5M21 9.5l-5 5" }) : h("path", { d: "M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" }))) as Element;

  const root = h("div", { class: () => cx("m-v360", failed() && "is-fallback", ready() && "is-ready", playing() && "is-playing", val(props.class)) },
    h("div", {
      class: "m-v360-view", role: "application", tabindex: () => (failed() ? null : "0"), "aria-roledescription": t`360° viewer`,
      "aria-label": () => L().viewer ?? (isVideo() ? t`360° video` : t`360° picture`), onKeyDown: key, onWheel: wheel, ref: look,
    }, canvas, video,
      () => (failed() ? h("div", { class: "m-v360-fallback" },
        val(props.poster) ? h(Picture, { class: "m-v360-poster", src: () => val(props.poster), alt: "", fit: "cover" }) : null,
        h("p", { class: "m-v360-note", role: "note" }, L().noWebgl ?? t`This 360° view needs WebGL, which this browser does not offer.`)) : null),
      () => (!failed() && !ready() ? h("div", { class: "m-v360-loading" },
        val(props.poster) ? h(Picture, { class: "m-v360-poster", src: () => val(props.poster), alt: "", fit: "cover" }) : null,
        h(Spinner, { class: "m-v360-spinner", size: "lg", label: () => L().loading ?? t`Loading 360° view` })) : null),
      () => (isVideo() && !failed() && !playing() ? h(IconButton, { class: "m-v360-bigplay", inverse: true, variant: "raised", shape: "round", size: "lg", title: false, icon: playGlyph, label: () => L().play ?? t`Play`, onClick: toggle }) : null)),
    props.controls === false ? null : () => (failed() ? null : h("div", { class: "m-v360-bar" },
      () => (isVideo() ? [
        btn("m-v360-play", () => (playing() ? pauseGlyph : playGlyph), () => (playing() ? L().pause ?? t`Pause` : L().play ?? t`Play`), toggle, playing),
        btn("m-v360-mute", speaker(), () => (muted() ? L().unmute ?? t`Unmute` : L().mute ?? t`Mute`), () => muted.set(!untrack(muted)), muted),
      ] : null),
      h("span", { class: "m-v360-spacer" }),
      props.gyro && DOE ? btn("m-v360-gyro", compassGlyph, () => (gyroOn() ? L().gyroOff ?? t`Stop looking with the device` : L().gyro ?? t`Look with the device`), () => { void gyro(); }, gyroOn) : null,
      btn("m-v360-reset", rotateCcw, () => L().reset ?? t`Reset view`, () => home()),
      props.compass === false ? null : btn("m-v360-compass", needle, () => L().compass?.(Math.round(yaw())) ?? t`Facing ${Math.round(yaw())}°, face forward`, () => home("yaw"))))) as HTMLElement;

  if (g) observeSize(surface, (s) => resize(s.width, s.height));
  return root;
}
