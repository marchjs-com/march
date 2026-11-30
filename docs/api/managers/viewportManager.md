`viewportManager` is the handle on the viewport manager itself: the lazily created singleton behind `viewport()`,
`configureViewport()` and `disposeViewport()`. It carries the lifecycle and options, not the screen readings.

## When to use

- Changing breakpoints or the mobile/desktop split: `viewportManager.configure({ breakpoints: { sm: 600, lg: 1100 } })`.
- Feeding the app's theme into `dark()`.
- Checking `alive()` or reading `config()`.
- Reading the environment: use `viewport()`.

## How it works

The manager holds a config (defaults: breakpoints `xs 0 / sm 640 / md 768 / lg 1024 / xl 1280 / xxl 1536`, containers
`xs 0 / sm 360 / md 560 / lg 800`, `mobile: "md"`, `desktop: "lg"`, `dark: null`) and at most one live `Viewport`.
`configure(partial)` merges the options (a `breakpoints` object you pass replaces the whole default set) and disposes the
live instance, removing its listeners. Because `get()` tracks a version signal, bindings that read through
`viewport()` re-subscribe to the new instance and update by themselves; `when:` bindings do the same. Start and dispose
are reported as `viewport:start` and `viewport:dispose`.

## Returns

`{ name: "viewport", get(), alive(), configure(partial), config(), dispose() }`.

## Example

```ts
import { viewportManager, viewport } from "march/managers";
import { resolvedTheme } from "march/ui"; // the app theme

// Do it at startup. The mobile/desktop names must exist in `breakpoints`.
viewportManager.configure({
  breakpoints: { sm: 0, md: 700, lg: 1100 },
  mobile: "md",
  desktop: "lg",
  dark: () => resolvedTheme() === "dark", // follow the app's theme instead of the system's
});

console.log(viewportManager.alive());       // false until viewport() is called
console.log(viewport().breakpoint());       // "sm", "md" or "lg"
```

## Common mistakes

- Passing a partial `breakpoints` and keeping `mobile: "md"`: if `md` is missing from your set, `mobile()` throws "unknown
  breakpoint". Keep `mobile` and `desktop` pointing at names you defined.
- Configuring late: all listeners are dropped and re-created, which is cheap but visible as a flicker if breakpoints change.
