// WebGL renderer. Like the canvas renderer, text is drawn at the model's x for every cluster
// (alignment by construction) and the gutter, selections and carets stay DOM; the text layer is
// one WebGL2 draw call: every cluster is a textured quad from a glyph atlas, tinted by its colour.
//
// The atlas: each (font, text) is drawn once into a 2D canvas at the screen's pixel density and
// packed in shelves; the texture is updated only where new glyphs were added. Right-to-left runs
// are atlas entries of their own (drawn with the canvas text direction), so Arabic keeps its
// joined forms, as in the canvas renderer. A full atlas is cleared and filled again with what the
// screen needs. Without WebGL2 the canvas renderer's 2D drawing is used.
import { CanvasRenderer } from './canvas-renderer.ts';
import type { DisplayList, ViewElements } from './dom-renderer.ts';
import type { Editor } from '../editor.ts';

const ATLAS = 2048, PAD = 2;

const VERT = `#version 300 es
in vec2 corner;            // 0..1 quad corner
in vec4 rect;              // x, y, w, h in CSS pixels
in vec4 uv;                // u0, v0, u1, v1
in vec4 color;
uniform vec2 view;         // canvas size in CSS pixels
out vec2 vUv;
out vec4 vColor;
void main() {
  vec2 p = rect.xy + corner * rect.zw;
  gl_Position = vec4(p.x / view.x * 2.0 - 1.0, 1.0 - p.y / view.y * 2.0, 0.0, 1.0);
  vUv = mix(uv.xy, uv.zw, corner);
  vColor = color;
}`;
const FRAG = `#version 300 es
precision mediump float;
in vec2 vUv;
in vec4 vColor;
uniform sampler2D atlas;
out vec4 outColor;
void main() {
  float a = texture(atlas, vUv).a * vColor.a;
  outColor = vec4(vColor.rgb * a, a); // premultiplied
}`;

/** left: CSS pixels between the anchor and the quad's left edge */
export type Glyph = { u0: number, v0: number, u1: number, v1: number, w: number, h: number, left: number };

type Rgba = [number, number, number, number];

export class WebGLRenderer extends CanvasRenderer {
  /** WebGL2 missing: the canvas renderer's drawing is used (the canvas is still free for 2D). */
  gl: WebGL2RenderingContext | null;
  prog: WebGLProgram | null = null;
  vao: WebGLVertexArrayObject | null = null;
  inst: WebGLBuffer | null = null;
  tex: WebGLTexture | null = null;
  uView: WebGLUniformLocation | null = null;
  data = new Float32Array(12 * 4096);
  atlasCanvas: HTMLCanvasElement;
  actx: CanvasRenderingContext2D;
  glyphs = new Map<string, Glyph>();
  shelf = { x: 0, y: 0, h: 0 };
  atlasDpr = 0;
  /** atlas area drawn since the last upload */
  dirty: [number, number, number, number] | null = null;
  colors = new Map<string, Rgba>();
  constructor(els: ViewElements) {
    super(els);
    this.kind = 'webgl';
    const gl = this.canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false });
    this.gl = gl;
    this.atlasCanvas = document.createElement('canvas');
    this.atlasCanvas.width = this.atlasCanvas.height = ATLAS;
    this.actx = this.atlasCanvas.getContext('2d', { willReadFrequently: false }) as CanvasRenderingContext2D;
    if (!gl) { this.kind = 'canvas'; return; }
    this.setup(gl);
  }
  setup(gl: WebGL2RenderingContext): void {
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type) as WebGLShader;
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('WebGL shader: ' + gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram() as WebGLProgram;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('WebGL program: ' + gl.getProgramInfoLog(prog));
    this.prog = prog;
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    const corners = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = (n: string) => gl.getAttribLocation(prog, n);
    gl.enableVertexAttribArray(loc('corner'));
    gl.vertexAttribPointer(loc('corner'), 2, gl.FLOAT, false, 0, 0);
    // One buffer of instances: rect (4), uv (4), colour (4).
    this.inst = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
    const stride = 12 * 4;
    for (const [name, off] of [['rect', 0], ['uv', 16], ['color', 32]] as [string, number][]) {
      gl.enableVertexAttribArray(loc(name));
      gl.vertexAttribPointer(loc(name), 4, gl.FLOAT, false, stride, off);
      gl.vertexAttribDivisor(loc(name), 1);
    }
    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ATLAS, ATLAS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.uView = gl.getUniformLocation(prog, 'view');
  }
  /** Clears the atlas (a new pixel density, or full). */
  resetAtlas(dpr: number): void {
    this.glyphs.clear();
    this.actx.clearRect(0, 0, ATLAS, ATLAS);
    // A white square for solid quads (swatches, label backgrounds).
    this.actx.fillStyle = '#fff';
    this.actx.fillRect(0, 0, 4, 4);
    this.shelf = { x: 8, y: 0, h: 8 };
    this.atlasDpr = dpr;
    this.dirty = [0, 0, ATLAS, ATLAS];
  }
  /** Linear 0..1 RGBA of a CSS colour. */
  rgba(css: string): Rgba {
    let c = this.colors.get(css);
    if (!c) {
      const x = this.actx, prev = x.fillStyle;
      x.fillStyle = '#000'; x.fillStyle = css;
      const s = String(x.fillStyle);
      x.fillStyle = prev;
      const m = /^#([0-9a-f]{6})$/i.exec(s);
      const r = /rgba?\(([^)]+)\)/.exec(s);
      if (m) { const n = parseInt(m[1], 16); c = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1]; }
      else if (r) { const p = r[1].split(',').map(Number); c = [p[0] / 255, p[1] / 255, p[2] / 255, p[3] ?? 1]; }
      else c = [0, 0, 0, 1];
      this.colors.set(css, c);
    }
    return c;
  }
  /**
   * The atlas entry of a text in a font; drawn now if new. Anchored at the left (ltr) or at the
   * right (rtl) like fillText with that alignment.
   * @param rowH CSS pixels
   */
  glyph(text: string, font: string, rtl: boolean, rowH: number): Glyph | null {
    const key = font + '\u0000' + (rtl ? 'r' : 'l') + '\u0000' + rowH + '\u0000' + text;
    let g = this.glyphs.get(key);
    if (g) return g;
    const x = this.actx, dpr = this.atlasDpr;
    x.font = font;
    x.fontKerning = 'none';
    const m = x.measureText(text);
    // Ink can reach outside the advance (italics, accents): the quad covers both.
    const left = Math.min(0, -m.actualBoundingBoxLeft) - PAD, right = Math.max(m.width, m.actualBoundingBoxRight) + PAD;
    const w = Math.ceil(rtl ? m.width + 2 * PAD : right - left), h = Math.ceil(rowH);
    const pw = Math.ceil(w * dpr), ph = Math.ceil(h * dpr);
    if (pw > ATLAS || ph > ATLAS) return null;
    let s = this.shelf;
    if (s.x + pw > ATLAS) { s = this.shelf = { x: 0, y: s.y + s.h + 1, h: 0 }; }
    if (s.y + ph > ATLAS) return null; // full: the caller clears and asks again
    const px = s.x, py = s.y;
    x.save();
    x.setTransform(dpr, 0, 0, dpr, px, py);
    x.textBaseline = 'middle';
    x.fillStyle = '#fff';
    x.direction = rtl ? 'rtl' : 'ltr';
    x.textAlign = rtl ? 'right' : 'left';
    const ax = rtl ? w - PAD : -left;
    x.fillText(text, ax, h / 2);
    x.restore();
    s.x += pw + 1; s.h = Math.max(s.h, ph);
    const d = this.dirty;
    this.dirty = d ? [Math.min(d[0], px), Math.min(d[1], py), Math.max(d[2], px + pw), Math.max(d[3], py + ph)] : [px, py, px + pw, py + ph];
    g = { u0: px / ATLAS, v0: py / ATLAS, u1: (px + pw) / ATLAS, v1: (py + ph) / ATLAS, w, h, left: rtl ? -(w - PAD) : left };
    this.glyphs.set(key, g);
    return g;
  }
  override drawRows(dl: DisplayList): void {
    const gl = this.gl;
    if (!gl) return super.drawRows(dl);
    const ed = this.ed;
    const c = this.canvas, dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, dl.layerWidth + 200), h = Math.max(1, dl.viewHeight + dl.lineHeight * 2);
    const top = Math.max(0, dl.scrollTop - dl.layerTop - dl.lineHeight);
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      c.style.width = w + 'px'; c.style.height = h + 'px';
      this.styles.clear();
    }
    c.style.top = top + 'px';
    if (this.atlasDpr !== dpr) this.resetAtlas(dpr);
    this.rows.clear();
    if (!ed) return;
    // Two tries: a full atlas is cleared once and the frame is collected again.
    let n = this.collect(dl, top, h);
    if (n < 0) { this.resetAtlas(dpr); n = Math.max(0, this.collect(dl, top, h)); }
    gl.viewport(0, 0, c.width, c.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.prog);
    gl.bindVertexArray(this.vao);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    if (this.dirty) {
      // Only the part of the atlas that changed goes to the GPU.
      const [x0, y0, x1, y1] = this.dirty;
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      const part = this.actx.getImageData(x0, y0, x1 - x0, y1 - y0);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, gl.RGBA, gl.UNSIGNED_BYTE, part);
      this.dirty = null;
    }
    gl.uniform2f(this.uView, w, h);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, n * 12), gl.DYNAMIC_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  }
  /**
   * Quads of the visible rows into this.data; the count, or -1 when the atlas filled up.
   */
  collect(dl: DisplayList, top: number, h: number): number {
    const ed = this.ed as Editor, lh = dl.lineHeight;
    let n = 0;
    const push = (x: number, y: number, qw: number, qh: number, g: Glyph | { u0: number, v0: number, u1: number, v1: number }, col: number[], alpha: number) => {
      if ((n + 1) * 12 > this.data.length) { const d = new Float32Array(this.data.length * 2); d.set(this.data); this.data = d; }
      const o = n++ * 12, D = this.data;
      D[o] = x; D[o + 1] = y; D[o + 2] = qw; D[o + 3] = qh;
      D[o + 4] = g.u0; D[o + 5] = g.v0; D[o + 6] = g.u1; D[o + 7] = g.v1;
      D[o + 8] = col[0]; D[o + 9] = col[1]; D[o + 10] = col[2]; D[o + 11] = col[3] * alpha;
    };
    const solid = { u0: 0.5 / ATLAS, v0: 0.5 / ATLAS, u1: 3.5 / ATLAS, v1: 3.5 / ATLAS };
    const text = (s: string, font: string, rtl: boolean, ax: number, y: number, rowH: number, col: number[], alpha: number) => {
      const g = this.glyph(s, font, rtl, rowH);
      if (!g) return false;
      // On whole device pixels: the atlas is sampled without filtering, so the glyph stays sharp.
      const dpr = this.atlasDpr;
      push(Math.round((ax + g.left) * dpr) / dpr, Math.round(y * dpr) / dpr, g.w, g.h, g, col, alpha);
      return true;
    };
    for (const row of dl.rows) {
      const sc = row.scale ?? 1, rowH = lh * sc;
      const font = (f: string) => (sc === 1 ? f : f.replace(/([\d.]+)px/, (_: string, x: string) => Number(x) * sc + 'px'));
      const y = row.y - top;
      if (y < -rowH || y > h + rowH) continue;
      const L = ed.layout.line(row.meta.line), ls = row.meta.ls;
      for (const run of row.runs) {
        if (run.widget) {
          const x = L.cl[run.k0], ww = run.widget.width;
          if (run.widget.data?.color) push(x + 2, y + rowH / 2 - 5, ww - 6, 10, solid, this.rgba(run.widget.data.color as string), 1);
          else if (run.widget.data?.label) {
            push(x + 3, y + 3, ww - 6, rowH - 6, solid, this.rgba('rgba(37,99,235,.12)'), 1);
            if (!text(run.widget.data.label as string, font(this.style('', false).font), false, x + 8, y, rowH, this.rgba('#2563eb'), 1)) return -1;
          }
          continue;
        }
        if (run.tab) continue;
        const reveal = run.c === 'c' && dl.reveal.some(([f, t]) => ls + run.from < t && ls + run.to > f);
        const st = this.style(run.c, reveal), f = font(st.font), col = this.rgba(st.color);
        const alpha = run.c === 'c' && ed.options.dimComments && !reveal ? st.opacity : 1;
        let k = run.k0;
        while (k < run.k1) {
          if (!L.rtl || !ed.layout.clusterIsRtl(L, row.meta.k, k)) {
            const s = L.text.slice(L.b[k], L.b[k + 1]);
            if (s !== ' ' && !text(s, f, false, L.cl[k], y, rowH, col, alpha)) return -1;
            k++; continue;
          }
          // Visually adjacent right-to-left clusters: one entry, drawn with the rtl direction.
          let e = k + 1;
          while (e < run.k1 && ed.layout.clusterIsRtl(L, row.meta.k, e) && Math.abs(L.cr[e] - L.cl[e - 1]) < 0.75) e++;
          if (!text(L.text.slice(L.b[k], L.b[e]), f, true, L.cr[k], y, rowH, col, alpha)) return -1;
          k = e;
        }
      }
    }
    return n;
  }
  override dispose(): void {
    const gl = this.gl;
    if (gl) { gl.deleteTexture(this.tex); gl.deleteBuffer(this.inst); gl.deleteProgram(this.prog ?? null); }
    super.dispose();
  }
}
