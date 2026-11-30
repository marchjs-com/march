`configureA11y` sets the options of the accessibility manager. You call it once at startup, before anything reads
`a11y`, to choose where the preferences are stored, what they start as, and whether March should actually change the
page. The options are merged into the current configuration; anything you leave out keeps its default.

## When to use

- You want different starting preferences (for example reduced motion by default for a calm product).
- Preferences must not be saved on the device (shared kiosk, tests): `storage: null`.
- Two apps share one origin and must not overwrite each other's choice: give each its own `storageKey`.
- You only want to read the preferences and apply them yourself: `apply: false`.

## Parameters

`configureA11y(config: Partial<A11yConfig>)`:

- `defaults` (`A11yPrefs`): what the preferences are before the person changes anything. Default is
  `DEFAULT_PREFS`: `motion: "system"`, `contrast: false`, `fontScale: 1`, and `underlineLinks`, `textSpacing`,
  `strongFocus` all `false`. It replaces the whole object, so give every key.
- `storageKey` (`string`, default `"m.a11y"`): the key the JSON record is saved under.
- `storage` (`{ getItem, setItem, removeItem } | null`, default `localStorage`): where it is saved. `null` keeps it in
  memory only. A storage that throws (blocked cookies) silently falls back to memory.
- `apply` (`boolean`, default `true`): set the `<html>` attributes, the root font size and the motion override. With
  `false` the manager still stores and reports preferences but changes nothing on the page.

## How it works

`configureA11y` calls `a11yManager.configure`. That merges the object into the config and disposes a live instance, so
the new options take effect on the next use. Disposing resets the page (flags removed, font size restored); the new
instance then reads storage again and applies what it finds.

## Example

```ts
import { configureA11y, a11y } from "march/managers";

// Run before the first a11y.prefs() / a11y.set() call
configureA11y({
  storageKey: "shop.a11y",
  defaults: {
    motion: "reduce",       // calm by default
    contrast: false,
    fontScale: 1,
    underlineLinks: true,   // links always underlined
    textSpacing: false,
    strongFocus: false,
  },
});

a11y.prefs().underlineLinks; // true until the person changes it
```

## Common mistakes

- Passing a partial `defaults` (for example only `{ motion: "reduce" }`): the missing keys become `undefined`. Spread
  `DEFAULT_PREFS` first: `defaults: { ...DEFAULT_PREFS, motion: "reduce" }`.
- Calling it late, after the person already saved preferences: saved values win over `defaults`.
