`disposeViewport()` removes every listener the viewport manager added (media queries, `resize`, `online` / `offline`,
`visibilitychange`, the data-saver hint) and the hidden element it used to read safe areas. The next use of `viewport()`
or of a `when:` attribute starts a new instance.

## When to use

- In tests, so one case's emulated window size or media state does not carry over.
- When the app is unmounted from a host page (a widget embedded in someone else's site).
- To change breakpoints or the source of `dark`, use `configureViewport(...)`; it disposes for you.

## How it works

`viewport()` is the app's single source for screen and environment signals, created lazily by `defineManager`. Each
signal (`width()`, `online()`, `dark()` and so on) starts listening on its first read, and every listener is registered
so it can be undone. Disposing runs all of those undo functions, removes the safe-area probe (the invisible `<div>`
placed in the `fx` layer), forgets the instance and emits `viewport:dispose` on the `managers` channel.

The manager has a version signal, so bindings that read through `viewport()` re-run and attach to the new instance.
`when:mobile`, `when:dark` and the other `when:` flags read `viewport().flag(name)` inside an effect, so after a dispose
they pick up the fresh state on their own.

Container sizes made with `container(el)` own a `ResizeObserver` that stops with the component that created it, not with
`disposeViewport`.

## Returns

`void`.

## Example

```tsx
import { viewport, configureViewport, disposeViewport } from "march/managers";

afterEach(() => disposeViewport());

test("a custom breakpoint set", () => {
  configureViewport({ breakpoints: { xs: 0, sm: 500, md: 700, lg: 900 } });
  expect(typeof viewport().up("lg")).toBe("boolean");
});

// in the app, <aside when:desktop>…</aside> keeps working across a dispose
```

## Common mistakes

- Using a stored `const vp = viewport()` after `disposeViewport()`: its listeners are gone and its signals no longer update.
- Calling it to "refresh" values. The signals already update on their own; dispose is for teardown.
