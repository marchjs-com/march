`webgl(gl, program, options)` turns a WebGL shader program into an animation target. You describe the scene as a
`state` object whose fields are the shader's uniforms (a time value, a colour, a position), and then animate those fields
with `animate()` or `timeline()` like any other property. Each frame the engine writes the new uniform values and calls
your draw function, so a shader background, a glowing orb or a transition effect runs in step with the DOM animations
around it, on the same clock, with the same pause, speed and reduced-motion handling.

## When to use

- A shader that should be driven by the animation engine instead of your own `requestAnimationFrame` loop: `webgl`.
- A 2D canvas drawing: use `canvas2d(canvas, draw, state)`, the same idea with a 2D context.
- Plain DOM elements or CSS variables: `animate(element, ...)`. No target wrapper is needed.
- A full 3D engine (models, lights, cameras): use that engine's own loop; `webgl` is for a few uniforms of a program you
  wrote yourself.

## How it works

You create the WebGL context, compile the program and set up the geometry yourself; `webgl()` only connects the program to
the animation engine. It returns a target object (`state`, `gl`, `program`, `draw()`). You pass that target as the first
argument of `animate()`:

```
const sky = webgl(gl, program, { state: { uTime: 0 }, draw: (gl) => gl.drawArrays(gl.TRIANGLES, 0, 6) });
animate(sky, { uTime: [0, 10] }, { duration: 10000, iterations: Infinity });
```

On every frame of the animation, after all fields were written, the engine calls `flush`: it does `gl.useProgram(program)`,
uploads every field of `state` as a uniform and then calls your `draw(gl, state)`. If the canvas is off screen, nothing is
drawn. Field values map to uniform types:

- a number goes to `uniform1f` (a `float`);
- an array of 2, 3 or 4 numbers goes to `uniform2fv`, `uniform3fv`, `uniform4fv`; other lengths go to `uniform1fv`;
- a colour (a CSS colour string such as `"#36f"`, or an animated colour) goes to a `vec4` in sRGB 0..1 with alpha.
  Colours between two keyframes are mixed in the OKLab space, so the mix looks even.

Fields that have no uniform with that name in the program are skipped silently (the location is looked up once and
remembered). `draw()` on the target uploads and draws immediately: use it for the first frame or after a resize.

## Parameters

- `gl` - a `WebGLRenderingContext` or `WebGL2RenderingContext`.
- `program` - a linked `WebGLProgram` that you created for that context.
- `options.state` - the initial state object. Its fields are the animatable properties and the uniform values, so give
  every animated field a starting value of the right type.
- `options.draw` - `(gl, state) => void`: issue the draw call (bind buffers, `drawArrays` or `drawElements`). The program
  is already in use and the uniforms already set.
- `options.uniforms` - optional map from a state field to a different uniform name, for example `{ time: "u_time" }`.

## Returns

A target (`{ state, gl, program, draw() }`) to pass to `animate()` or `timeline().add()`. Read the current values from
`target.state`.

## Example

```tsx
import { animate, webgl } from "march/motion";

function Glow() {
  // use:start runs once with the canvas element, after it exists.
  const start = (canvas: HTMLCanvasElement) => {
    const gl = canvas.getContext("webgl")!;
    const program = compile(gl, vertexSource, fragmentSource); // your own helper: shaders + link
    // A full-screen quad (6 vertices) is bound by the helper; here we only draw it.
    const target = webgl(gl, program, {
      state: { uTime: 0, uTint: "#3366ff" },
      draw: (g) => g.drawArrays(g.TRIANGLES, 0, 6),
    });
    animate(target, { uTime: [0, 6.28], uTint: ["#3366ff", "#ff3399"] }, {
      duration: 4000, iterations: Infinity, direction: "alternate", easing: "linear",
    });
  };
  return <canvas width="640" height="360" use:start />;
}
```

## Common mistakes

- Naming a state field differently from its uniform (`time` against `u_time`): the field is skipped silently. Rename it or map
  it with `options.uniforms`.
- Animating a field with a string that is not a colour (for example `"1px"`): only numbers, number arrays and colours are
  uploaded.
- Doing per-frame GL setup (viewport, buffers, blending) somewhere else: put it in `draw`, which runs every frame after the
  uniforms are set.
- Expecting 60 fps when the canvas is hidden: the scene is not drawn while the canvas is off screen.
