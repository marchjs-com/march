// Type tests (tsc --noEmit): animate() takes every engine target (elements, canvas2d, cssVars, plain objects);
// DragOptions fields are all optional.
import { animate, canvas2d, cssVars, type DragOptions } from "../src/motion/index.ts";

declare const canvas: HTMLCanvasElement;
declare const el: HTMLElement;
animate(el, [{ opacity: 0 }, { opacity: 1 }]);
animate(canvas2d(canvas, (s, ctx) => ctx.fillRect(s.x, 0, 10, 10), { x: 0 }), [{ x: 0 }, { x: 100 }], { duration: 300 });
animate(cssVars(el, { "--glow": "<number>" }), [{ "--glow": 0 }, { "--glow": 1 }]);
animate({ value: 0 }, [{ value: 0 }, { value: 1 }]);
const d: DragOptions = { axis: "x" };
void d;
