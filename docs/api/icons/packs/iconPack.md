`iconPack(id)` returns the registered icon pack with that id, or `undefined` when there is none. A pack is the object
you gave to `registerIconPack`: its `id`, display `name`, `license`, optional `count`, `version`, `source`, `home`, `mode`
and the `resolve(name)` function that finds icons. Use it to inspect a pack, show its credits, or check that a pack is
installed before relying on its icons.

## When to use

- Show "Icons by Lucide, ISC license" in an About dialog: read `name` and `license` from the pack.
- Test whether a pack is available (`if (!iconPack("lucide")) …`) and register it or fall back to another one.
- Get an icon straight from one pack's `resolve` without the `"pack:name"` string.
- To list all packs, use **iconPacks**. To get an icon, use **icon** or **loadIcon**.

## How it works

It is a plain lookup in the registry that `registerIconPack` fills (a `Map` keyed by id). It is not reactive: it returns
what is registered at the moment you call, and it does not trigger an update when a pack is registered later. The March set
is always registered, under the id `"march"`. Registering a pack with an id already in use replaces the earlier one.

## Parameters

- `id` — the pack prefix as written in names (`"lucide"`, `"tabler"`, `"march"`).

## Returns

The `IconPack` object, or `undefined`. Its fields: `id`, `name`, `license` (an SPDX id such as MIT or ISC), and optional
`viewBox`, `mode` (`"stroke"` or `"fill"`), `count`, `version`, `source`, `home`; and `resolve(name)`, which returns an
`IconDef`, `undefined` or a promise of either.

## Example

```ts
import { iconPack, registerIconPack } from "march/icons/packs";
import lucide from "march/icons/lucide/pack";

registerIconPack(lucide);

const pack = iconPack("lucide");
if (pack) {
  console.log(`${pack.name} ${pack.version ?? ""} (${pack.license}), ${pack.count ?? "?"} icons`);
  console.log(pack.home);
  const user = await pack.resolve("user"); // an IconDef, or undefined if the name does not exist
}

iconPack("nope"); // undefined
```

## Common mistakes

- Using the result without checking for `undefined`.
- Reading it in a reactive scope and expecting it to update when a pack is registered later: it does not; use `icon()`
  for reactive icons.
- Calling `pack.resolve` and drawing the result without awaiting: it may be a promise.
