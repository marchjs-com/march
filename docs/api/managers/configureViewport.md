`configureViewport` sets the breakpoints and the meaning of "mobile", "tablet", "desktop" and "dark" for the whole app.
The viewport manager (`viewport()`) is the single place where March asks the browser about its environment: screen
width and the breakpoint it falls in, container size, dark mode, reduced motion and data, pointer type, online state,
tab visibility, orientation and safe areas. Each answer is a signal, so markup and effects update when it changes.

## When to use

- Your design uses other widths than the defaults (a breakpoint at 900 px, or names like `compact`).
- Mobile should end at a different width, or "desktop" start elsewhere.
- Your app has its own theme switch and `dark()` must follow it instead of the system setting: pass `dark`.
- If the defaults suit you, never call it; use `vp.up("lg")`, `vp.mobile()` or `when:` attributes directly.

## How it works

`configureViewport(config)` merges the options and disposes the live manager; the next `viewport()` call builds a new
one. Bindings read through the manager and follow the new instance, so a re-configure at run time updates what is
on screen. Each signal starts listening on first read. `when:` attributes (`<aside when:desktop>`) hide an element
when its flag is off; `when:md={false}` shows it only below that breakpoint's width. Container breakpoints
(`viewport().container(el)`) use `config.containers` unless you pass your own.

## Parameters

- `config.breakpoints` — `Record<string, number>` of name to minimum width in px. Default `xs 0, sm 640, md 768, lg
  1024, xl 1280, xxl 1536`. The given object replaces the whole default set.
- `config.containers` — same shape for container queries. Default `xs 0, sm 360, md 560, lg 800`.
- `config.mobile` — the breakpoint name below which the viewport is "mobile". Default `"md"`.
- `config.desktop` — the breakpoint from which it is "desktop"; between the two it is "tablet". Default `"lg"`.
- `config.dark` — `() => boolean` that decides `dark()`; `null` (default) uses `prefers-color-scheme`.

## Returns

Nothing (`void`).

## Example

```tsx
import { configureViewport, viewport } from "march/managers";
import { resolvedTheme } from "march/ui";

configureViewport({
  breakpoints: { phone: 0, tablet: 700, desktop: 1100 },
  mobile: "tablet",
  desktop: "desktop",
  dark: () => resolvedTheme() === "dark", // follow the app's theme, not only the OS
});

const vp = viewport();
<nav when:mobile>…</nav>;
<aside when:desktop>{() => (vp.up("desktop") ? "wide" : "narrow")}</aside>;
```

## Common mistakes

- Giving a partial `breakpoints` object and then using a name you left out: the object replaces the default set.
- Naming `mobile` or `desktop` after a breakpoint that does not exist.
