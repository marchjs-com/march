`registerIconPack(pack)` adds an icon set to March so that `icon("id:name")`, `<Icon name="id:name">` and loadIcon can
find its icons. A pack is a small object: an `id` (the prefix in names), a `name`, a `license`, and a `resolve(name)`
function that returns the icon (or a promise of it). It returns a function that removes the pack again.

## When to use

- Using a pack that March generated from an open-source set (`march icons add lucide`): register its default export once at
  start-up (`registerIconPack(lucide)`).
- Your own icon set, or icons fetched from your server: write the object yourself.
- Only fixed, known icons: skip packs and import single icons (`import { user } from "march/icons/lucide"`); nothing needs
  registering for that.

## How it works

The pack is stored by `id`, replacing any pack that had the same id. For the same id, icons that have not resolved yet
(still loading, or not found) are forgotten and asked again, and a signal is bumped: every `icon()` that is waiting on
an unregistered pack, such as a `<Icon name="lucide:user">` rendered before the registration, notices and fills in by
itself, so registration order does not matter. Icons that already resolved stay cached. The returned function removes the
pack, only if that same object is still the registered one for the id (so a replacement made later is not removed by a
stale cleanup). Removing a pack also drops its cached icons: icons already drawn from it go blank, and `icon()` asks
again if a pack with that id is registered later.

The `IconPack` shape: `id`, `name`, `license` (SPDX id), optional `viewBox`, `mode` (`"stroke"` or `"fill"`), `count`,
`version`, `source`, `home` (informational), and `resolve(name)`.

## Parameters

- `pack` — the `IconPack` object. `resolve(name)` gets the name as written in the set (`"arrow-left"`) and may return an
  `IconDef`, `undefined` (no such icon) or a promise of either, for sets that load lazily.

## Returns

`() => void`: unregisters the pack.

## Example

```tsx
import { registerIconPack, Icon, packIcon } from "march/icons/packs";
import lucide from "march/icons/lucide/pack";

// a generated pack: one line
registerIconPack(lucide);

// your own pack: icons fetched from the server on first use
const remote = registerIconPack({
  id: "brand",
  name: "Brand icons",
  license: "Proprietary",
  async resolve(name) {
    const res = await fetch(`/icons/${name}.json`);   // { "d": ["M…", …] }
    return res.ok ? packIcon(name, (await res.json()).d) : undefined;
  },
});

const demo = () => <Icon name="brand:logo" size="xl" label="Our logo" />;

// later, e.g. on sign-out
remote();
```

## Common mistakes

- Registering inside a component that renders many times: register once at start-up.
- A `resolve` that throws for unknown names: return `undefined` instead.
- Expecting icons drawn from a removed pack to stay on screen: they go blank, because the pack's cached icons are dropped
  with it. Remove a pack only when you want them gone.
- Using an id that clashes with an existing one (`"march"`): it replaces that set's lookup.
