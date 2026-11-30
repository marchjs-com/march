`parseIconRef(ref)` splits an icon reference into its pack id and its icon name: `"lucide:user"` becomes
`["lucide", "user"]`, and a name with no prefix, `"user"`, becomes `["march", "user"]` (the March set). It is the small
rule behind `icon()`, `loadIcon()` and `<Icon name>`, exported so tools that read icon names (pickers, validators,
generators) use the same one.

## When to use

- A picker or form that accepts `"pack:name"` and needs the two parts.
- A validator: `iconPack(parseIconRef(ref)[0])` tells whether the pack exists.
- To draw or load an icon, call **icon** / **loadIcon** directly; they parse for you.

## How it works

It finds the first `:`. No colon: the pack is `"march"` and the whole text is the name. With a colon: the text before it
is the pack, everything after it is the name, and a later colon stays in the name (`"a:b:c"` gives `["a", "b:c"]`).
It does not check that the pack is registered or that the icon exists, and it does not trim or change case.

## Parameters

- `ref` — the icon reference.

## Returns

A tuple `[pack, name]` of two strings.

## Example

```ts
import { parseIconRef, iconPack } from "march/icons/packs";

parseIconRef("lucide:user");        // ["lucide", "user"]
parseIconRef("chevron-down");       // ["march", "chevron-down"]
parseIconRef("tabler:chart-bar");   // ["tabler", "chart-bar"]
parseIconRef(":user");              // ["", "user"] (an empty pack id)

// is the pack of a typed reference installed?
const [pack, name] = parseIconRef("phosphor:heart");
console.log(name, iconPack(pack) ? "installed" : "pack not registered");
```

## Common mistakes

- Expecting validation: a reference like `"nope:zzz"` parses fine.
- Writing `"march:user"` and `"user"` as different icons: they are the same icon.
- Passing `undefined`: it needs a string (`icon()` handles an empty value for you).
