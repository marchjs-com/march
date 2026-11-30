`loadIcon(ref)` fetches one icon by name and returns a promise of it: `await loadIcon("lucide:user")`. Unlike `icon()`,
which is reactive and gives you an empty placeholder until the icon arrives, `loadIcon` waits and then tells you plainly
whether the icon exists: the icon, or `undefined` when the pack or the name is unknown. Use it in code that is not
a reactive scope.

## When to use

- Checking that a name is valid (a form field where the user types an icon name, a build or test script).
- Getting the icon object to hand to something outside JSX: a canvas, an exported file, `svgIcon`, a third-party widget.
- Preloading icons before they are shown, so nothing flashes in.
- Drawing in JSX or a component: use **icon(ref)** or `<Icon name="…">`, which update by themselves.

## How it works

`ref` is split with `parseIconRef` into pack id and name (no prefix means the March set). The function looks the pack up in
the registry and calls its `resolve(name)`; whatever it returns (an icon, `undefined`, or a promise) is wrapped in a
promise. If no pack has that id it resolves to `undefined` immediately, without an error. It does not use the cache
that `icon()` keeps, and it does not wait for a pack that is registered later; register the pack first. If the pack's
loader itself fails (a network error), the promise rejects, so catch it when the pack is loaded over the network.

## Parameters

- `ref` — `"user"` or `"pack:name"`, as in `icon()`.

## Returns

`Promise<IconDef | undefined>`.

## Example

```ts
import { registerIconPack, loadIcon } from "march/icons/packs";
import { svgIcon } from "march/icons";
import lucide from "march/icons/lucide/pack";

registerIconPack(lucide);

// validate a name typed by the user, then show a preview
export async function previewIcon(ref: string, host: HTMLElement): Promise<boolean> {
  const def = await loadIcon(ref);
  if (!def) return false;            // unknown pack or name
  host.replaceChildren(svgIcon(def, "m-svg m-svg-xl", ref));
  return true;
}

await previewIcon("lucide:user", document.body);   // true
await previewIcon("lucide:no-such-icon", document.body); // false
```

## Common mistakes

- Using it inside JSX and expecting a value: it returns a promise. `icon()` is the synchronous, reactive one.
- Calling it before `registerIconPack`: the answer is `undefined`.
- Not awaiting: `if (loadIcon(ref))` is always true because a promise is truthy.
