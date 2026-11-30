`viewport()` returns the environment manager: one place that answers "how big is the screen, what does the user prefer,
and what state is the browser in" as reactive values. Instead of calling `matchMedia` and adding `resize` listeners
yourself, you read `vp.mobile()` or `vp.dark()` inside a binding and the UI follows. March itself calls `matchMedia` only
here, so the whole app shares the same listeners.

## When to use

- Layout that depends on width (breakpoints) or on an element's own width (containers).
- Reacting to user preferences: dark mode, reduced motion, reduced data, high contrast.
- Input and connection state: touch vs mouse, hover, online or offline, tab visible or hidden, orientation, safe areas.
- Showing or hiding an element declaratively with the `when:` prop.
- For which tab is active across browser tabs, use `appWindow()`; for the app's chosen theme, use the theme API (pass it as
  the `dark` source).

## How it works

Every reading is lazy: a signal is created on its first read and starts listening then, so an app that never asks for
`online` adds no `online` listener. Reading a method inside a binding, `effect` or computed makes it reactive; outside,
you get the current value. Values only notify when they actually change, and each change is reported as a
`viewport:change` event (`{ name, value }`).

Breakpoints are minimum widths in px, defaults `xs 0`, `sm 640`, `md 768`, `lg 1024`, `xl 1280`, `xxl 1536`.
`up("md")` is "at least md wide", `down("md")` is narrower than md, `breakpoint()` is the name of the largest one that
matches. `mobile()` is below `config.mobile` (default `md`), `desktop()` is `config.desktop` (default `lg`) and up, and
`tablet()` is in between. An unknown breakpoint name throws an error that lists the valid ones.

## Returns

The `Viewport` object:

- Size: `width()`, `height()`, `breakpoint()`, `up(bp)`, `down(bp)`, `mobile()`, `tablet()`, `desktop()`.
- Preferences: `dark()`, `reducedMotion()`, `reducedData()` (prefers-reduced-data or the Save-Data hint),
  `highContrast()`.
- Input: `touch()` (primary pointer is coarse), `pointer()` (`"coarse" | "fine" | "none"`), `hover()`.
- State: `online()`, `visible()` (tab is visible), `orientation()` (`"portrait" | "landscape"`),
  `safeArea()` (`{ top, right, bottom, left }` in px from `env(safe-area-inset-*)`).
- `media(query)`: any media query as a boolean, cached per query string.
- `container(el, breakpoints?)`: watches an element's width with a `ResizeObserver` and returns `{ width, name, up(bp) }`;
  it also writes the current name to the element as `data-m-bp`. Default container breakpoints are `xs 0`, `sm 360`,
  `md 560`, `lg 800`. Inside a component it stops with the component.
- `flag(name)`: a `() => boolean` for a flag name, as used by `when:`.
- `dispose()`: removes every listener.

`dark()` follows `prefers-color-scheme` unless you configure a source: `configureViewport({ dark: () =>
resolvedTheme() === "dark" })`.

## The `when:` prop

`<aside when:desktop>` shows the element only while the flag is on; `when:desktop={false}` shows it only while it is off.
Flags: `mobile`, `tablet`, `desktop`, `dark`, `light`, `reducedMotion`, `reducedData`, `highContrast`, `touch`, `mouse`,
`hover`, `online`, `offline`, `visible`, `portrait`, `landscape`, or any breakpoint name (meaning "at least this wide").
A typo throws when the element is created. The element is hidden with the `hidden` attribute, not removed, so use
`<Show>` when a component should not be created at all.

## Example

```tsx
import { viewport } from "march/managers";

function Dashboard() {
  const vp = viewport();
  let cardsEl!: HTMLElement;

  // The container's own width decides the grid, wherever the panel is placed
  const size = vp.container(cardsEl);

  return (
    <div>
      <aside when:desktop>Filters</aside>
      <p when:offline>You are offline: showing saved data.</p>
      <video when:reducedData={false} src="/intro.mp4" />
      <section ref={cardsEl} style={{ "padding-bottom": () => `${vp.safeArea().bottom}px` }}>
        {() => (vp.mobile() ? "One column" : `Grid for ${size.name()}`)}
      </section>
    </div>
  );
}
```

## Common mistakes

- Reading `vp.mobile()` once into a plain variable: it is a snapshot. Read it inside JSX `{() => ...}` or an effect.
- Using `when:` when the element should not exist at all: it only toggles `hidden`.
- Calling `container(el)` before the element exists, or passing a missing element.
- Assuming `reducedMotion()` is a setting you can write: it mirrors the system preference.
