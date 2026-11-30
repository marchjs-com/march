`iconPacks()` returns the list of icon packs that are registered right now, with the March set first. It is how you build
a pack picker, an "icon libraries used" credits page or an icon-browser that offers every set available.

## When to use

- A settings screen or editor that lets the user choose a pack from those that are installed.
- A credits / licences list: each pack carries `name`, `license`, `version` and `home`.
- Looking up one pack by id: use **iconPack(id)**.

## How it works

It copies the registry into a new array in registration order. The March set registers itself first when
`march/icons/packs` loads, so it is always `[0]`; packs you register follow, and re-registering an id keeps that pack's
original position. Because it returns a copy, changing the array does not affect the registry. The function is not
reactive: it is a snapshot, so read it again (for example after you call `registerIconPack`) or keep your own signal
that you set when you register.

## Parameters

None.

## Returns

`IconPack[]`: `{ id, name, license, viewBox?, mode?, count?, version?, source?, home?, resolve }` for each pack.

## Example

```tsx
import { iconPacks, registerIconPack } from "march/icons/packs";
import lucide from "march/icons/lucide/pack";
import tabler from "march/icons/tabler/pack";

registerIconPack(lucide);
registerIconPack(tabler);

// credits for the About page
function IconCredits() {
  return (
    <ul>
      <For each={iconPacks()} key="id">
        {(p) => (
          <li>
            {p().name} {p().version} - {p().license}
            {p().count ? <small> ({p().count} icons)</small> : null}
          </li>
        )}
      </For>
    </ul>
  );
}
```

## Common mistakes

- Expecting the list to update by itself when a pack is registered later: it is a snapshot.
- Assuming a pack has `count` or `version`: they are optional.
- Mutating the returned array to unregister a pack: use the function that `registerIconPack` returned.
