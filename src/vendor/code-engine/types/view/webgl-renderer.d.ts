import { CanvasRenderer } from './canvas-renderer.ts';
import type { DisplayList, ViewElements } from './dom-renderer.ts';
/** left: CSS pixels between the anchor and the quad's left edge */
export type Glyph = {
    u0: number;
    v0: number;
    u1: number;
    v1: number;
    w: number;
    h: number;
    left: number;
};
type Rgba = [number, number, number, number];
export declare class WebGLRenderer extends CanvasRenderer {
    /** WebGL2 missing: the canvas renderer's drawing is used (the canvas is still free for 2D). */
    gl: WebGL2RenderingContext | null;
    prog: WebGLProgram | null;
    vao: WebGLVertexArrayObject | null;
    inst: WebGLBuffer | null;
    tex: WebGLTexture | null;
    uView: WebGLUniformLocation | null;
    data: Float32Array<ArrayBuffer>;
    atlasCanvas: HTMLCanvasElement;
    actx: CanvasRenderingContext2D;
    glyphs: Map<string, Glyph>;
    shelf: {
        x: number;
        y: number;
        h: number;
    };
    atlasDpr: number;
    /** atlas area drawn since the last upload */
    dirty: [number, number, number, number] | null;
    colors: Map<string, Rgba>;
    constructor(els: ViewElements);
    setup(gl: WebGL2RenderingContext): void;
    /** Clears the atlas (a new pixel density, or full). */
    resetAtlas(dpr: number): void;
    /** Linear 0..1 RGBA of a CSS colour. */
    rgba(css: string): Rgba;
    /**
     * The atlas entry of a text in a font; drawn now if new. Anchored at the left (ltr) or at the
     * right (rtl) like fillText with that alignment.
     * @param rowH CSS pixels
     */
    glyph(text: string, font: string, rtl: boolean, rowH: number): Glyph | null;
    drawRows(dl: DisplayList): void;
    /**
     * Quads of the visible rows into this.data; the count, or -1 when the atlas filled up.
     */
    collect(dl: DisplayList, top: number, h: number): number;
    dispose(): void;
}
export {};
