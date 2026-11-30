`icon(ref)` turns an icon name into an icon object you can pass to any `icon` prop: `icon("user")` (the March set),
`icon("lucide:user")` or `icon("tabler:chart-bar")` (a registered pack). Use it when the name is only known at run time
(from a database, a config file, a user's choice) or when you want an icon from an outside set without importing it
file by file.

## When to use

- The icon name arrives as data: **icon**.
- You know the icon at write time: import it directly (`import { user } from "march/icons/lucide"` or from
  `march/icons`) for the smallest bundle; March's compiler also turns a literal name in an icon prop into such an import.
- You only need to know whether an icon exists, or you need it outside a reactive scope: **loadIcon**.
- The pack is not registered yet: call `registerIconPack` first.

## How it works

`ref` is `"name"` or `"pack:name"`; the part before the first `:` is the pack id (no prefix means the March set). The
function asks that pack's `resolve(name)` once and caches the answer in a signal per name. Many packs load their icons
lazily, so `resolve` may return a promise: until it arrives `icon()` returns an empty icon (a definition with no
shapes), draws nothing, and then, because the signal is read, whatever is rendering it updates by itself when the icon
is there. So call it where it can be tracked (in JSX, a getter, a `computed` or `effect`), not once at module load.

Other behaviours:

- An empty or `undefined` ref gives the empty icon.
- A pack that is not registered gives the empty icon and is asked again when any pack is registered later, so order of
  registration does not matter.
- A name the pack does not know settles to the empty icon for good: no error is thrown.
- A lazy load that fails (a network error) is not cached: the icon stays empty, and the next call asks the pack again.
- The March set accepts both `"arrow-left"` and `"arrowLeft"`.

## Parameters

- `ref` — `"user"`, `"lucide:user"`, `"tabler:chart-bar"`, or `undefined`.

## Returns

An `IconDef`. It can be shape-less (loading, unknown, no ref); `<Icon>` and `Button` draw it as an empty box of the
right size, which avoids layout jumps.

## Example

```tsx
import { registerIconPack, icon } from "march/icons/packs";
import lucide from "march/icons/lucide/pack";
import { Button } from "march/ui";

registerIconPack(lucide);

// the icon name comes from data
const actions = [
  { id: "save", label: "Save", icon: "lucide:save" },
  { id: "share", label: "Share", icon: "lucide:share-2" },
];

function Toolbar() {
  return (
    <div>
      <For each={actions}>
        {(a) => <Button icon={icon(a().icon)}>{a().label}</Button>}
      </For>
    </div>
  );
}
```

## Common mistakes

- Calling `icon()` once at the top of the module and storing the result: you keep the empty placeholder. Call it where
  it is tracked, or await `loadIcon()`.
- A typo in the name or pack id: it fails silently as an empty icon, so check with `loadIcon()` while developing.
- Using it for every icon in an app: each pack icon then loads at run time. Prefer direct imports for fixed icons.
