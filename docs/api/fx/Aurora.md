`Aurora` fills its parent with a few large, heavily blurred blobs of colour that drift slowly, like northern lights. It is
a soft, calm background for hero sections, login screens and cards, and it needs no canvas or JavaScript animation:
it is made of plain elements animated with CSS.

## When to use

- A glowing, atmospheric background behind a title or a card: **Aurora**.
- Many small moving dots with connecting lines: `Particles`.
- A film-grain texture over a surface: `Noise`.
- A single static gradient: plain CSS (`background: linear-gradient(...)`) is enough and cheaper.

## How it works

`Aurora(props)` returns one `<div class="m-aurora" aria-hidden="true">` holding up to four `<span class="m-aurora-blob">`
elements, one per colour. The container is `position: absolute; inset: 0; overflow: hidden; z-index: 0` with
`filter: blur(60px) saturate(140%)`, `opacity: 0.55` and `pointer-events: none`. Every blob is a circle of `45vmax` with
`mix-blend-mode: screen`, coloured through the CSS variable `--m-aurora-color`, and moves on its own CSS animation
(`m-aurora`, 18 to 30 seconds per cycle, with different delays so the blobs never line up).

- The parent must be **positioned** (`position: relative`, or any non-static value), otherwise the aurora is placed
  relative to a farther ancestor.
- Because it sits at `z-index: 0`, give the content on top `position: relative` and a higher `z-index`.
- It is purely visual: hidden from assistive technology and it never captures the pointer.
- With `prefers-reduced-motion: reduce` the animation is switched off and the blobs stay in their starting places.
- The blur is done by the browser's filter, which is the expensive part: keep it to one or two auras per screen, and
  not behind scrolling lists.
- The module is lazily loaded: `march/fx` is a separate entry with its own CSS (`import "march/fx/fx.css"` is done by
  the module itself).

## Props

- `colors` (`string[]`, default `["#6d5dfc", "#22d3ee", "#a3e635"]`): CSS colours, one per blob. Only the first **four**
  are used; extra entries are ignored. An array with one colour gives one blob. Values are read once, not reactive.
- `class`: extra classes on the container (for example to change the size with your own CSS).

## Example

```tsx
import { Aurora } from "march/fx";

function Login() {
  return (
    <main style={{ position: "relative", minHeight: "100vh", display: "grid", placeItems: "center" }}>
      {/* Brand colours from the theme tokens */}
      <Aurora colors={["var(--m-primary)", "#22d3ee", "#f472b6"]} />
      <form style={{ position: "relative", zIndex: 1 }}>
        <h1>Welcome back</h1>
        {/* fields … */}
      </form>
    </main>
  );
}
```

## Common mistakes

- Using it in a parent that is not positioned: it then covers the wrong box.
- Expecting the blobs to follow a `colors` signal: the list is read once; re-create the component to change it.
- Putting text straight over bright colours: raise the contrast of the content, or pick darker colours.
