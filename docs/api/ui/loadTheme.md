`loadTheme(id)` loads the stylesheet of a colour theme (`neon`, `cream`, `night`…) and tells you when it is ready. March
ships a theme as a small CSS file; the app only downloads the ones it uses. `setColorTheme()` and the theme picker
call it before they switch, so the page never flashes half-styled. You call it yourself to warm a theme up ahead of
time, for example while the pointer hovers a preview card.

## When to use

- Switching the page's theme: `setColorTheme(id)`, which loads first and then switches.
- Making sure a theme's CSS is present before you draw something in it (a `ThemePreview`, a card drawn with
  `data-m-theme="neon"`): `await loadTheme("neon")`.
- Choosing the light / dark / system mode: `setTheme()`; that is a different thing and needs no stylesheet.
- Adding a theme of your own: `registerThemes([...])` first, with an `href` (a stylesheet) or a `load` function (a
  theme made at run time); `loadTheme` then uses it.

## How it works

- The default theme (`hadi`) is already in the base CSS: it resolves to `true` at once.
- Without a DOM (a server) it resolves to `true` and does nothing.
- A theme registered with its own `load()` is loaded by that function; its result is returned.
- Otherwise it adds `<link rel="stylesheet" data-m-theme-css="id">` to `<head>` once. The address is the theme's `href`
  or `themes/<id>.css` under the app's root (see `setThemeBase`; `march build` copies the files; an app on the CDN
  finds them through `<meta name="march-themes">`). The stylesheet comes from your own origin, so a strict
  `style-src 'self'` policy is fine.
  The address goes through `appUrl()` as it is (there is no `http://localhost` fallback).
- Calling it again for the same theme returns the same promise: the file is not fetched twice. If the theme's `href`
  changed since (for example `registerThemes` gave it one after the first call), the stale link is replaced and anyone
  waiting on it gets the new answer.
- The promise **never rejects**: it resolves `true` when the file loaded and `false` when it could not. A link that
  failed is removed, so the next call tries again.
- A colour theme saved by the page at load, before your `registerThemes` ran, is loaded again from its registered
  `href` or `load()` once it is registered.

## Parameters

- `id` — the theme id, such as `"neon"`. It must be a built-in theme or one you registered.

## Returns

A `Promise<boolean>`: `true` when the theme is ready, `false` when its stylesheet failed to load.

## Example

```tsx
import { loadTheme, setColorTheme, ThemePreview, Button } from "march/ui";

function NeonOffer() {
  let $ready = false;
  return <div>
    {/* warm the stylesheet while the pointer is over the button, so the preview is instant */}
    <Button on:pointerenter={() => { void loadTheme("neon").then((ok) => { $ready = ok; }); }}
      on:click={() => setColorTheme("neon")}>Try Neon</Button>
    <If when={$ready}><ThemePreview id="neon" /></If>
  </div>;
}
```

## Common mistakes

- Treating `false` as "unknown theme": it means the file did not load (wrong path or network). Check the address
  shown in the console warning.
- Calling `loadTheme` and then expecting the page to switch: it only loads; use `setColorTheme` to apply.
- Forgetting to copy the theme files in a custom build: set `setThemeBase()` to where they are served.
