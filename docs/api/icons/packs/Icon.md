`Icon` from `march/icons/packs` is the `<Icon>` of `march/icons` with one extra prop, `name`. Instead of an imported icon
object you can write the icon's name, `<Icon name="lucide:user" />`, and it is looked up in the registered icon packs.
Everything else (sizes, label, class, repainting in place) is exactly the plain `Icon`.

## When to use

- The icon is chosen by name at run time, or comes from an icon pack: **Icon** from `march/icons/packs`.
- A fixed icon from the March set: the plain `Icon` from `march/icons` with `of={users}` (smaller; no pack code).
- A name that never changes in a component's `icon` prop (Button, Card…): write `icon="lucide:heart"` there; the
  compiler imports that one icon for you.

## How it works

The component passes a getter to the base `Icon`: `of` is the `of` you gave, or, when you gave none, `icon(name)`.
`icon()` is reactive, so the first draw may be an empty `<svg>` while a lazily loaded pack fetches the icon, and the same
`<svg>` repaints when it arrives; the same happens if you register the pack after the icon is on screen, or switch
`name` from a signal. `size`, `label` and `class` pass through as live values. The pack's own look (its grid, stroke
width, filled or outlined mode and right-to-left mirroring) is applied by the icon's paint hook, so a Phosphor icon and
a Lucide icon each look as their authors designed them. Unknown names and unregistered packs draw nothing, without an error.

## Props

- `name` — `"user"` (the March set) or `"pack:name"` (`"lucide:user"`, `"tabler:chart-bar"`). The pack must be
  registered with `registerIconPack`.
- `of` — an icon object. Wins over `name` when both are given.
- `size` — `"xs"` | `"sm"` | `"md"` (default) | `"lg"` | `"xl"` | `"em"`, as in the plain Icon.
- `label` — accessible name; without it the icon is decorative (`aria-hidden`).
- `class` — extra classes on the `<svg>`.

## Example

```tsx
import { Icon, registerIconPack } from "march/icons/packs";
import lucide from "march/icons/lucide/pack";
import tabler from "march/icons/tabler/pack";

registerIconPack(lucide);
registerIconPack(tabler);

function PackPreview() {
  let $pack = "lucide";
  return (
    <div>
      <button on:click={() => ($pack = $pack === "lucide" ? "tabler" : "lucide")}>Switch pack</button>
      {/* the name follows the signal: the same <svg> is repainted with the other pack's icon */}
      <Icon name={`${$pack}:chart-bar`} size="xl" label="Chart" />
      <Icon name="search" />   {/* no prefix: the March set */}
    </div>
  );
}
```

## Common mistakes

- Forgetting `registerIconPack(...)`: nothing is drawn and nothing warns you.
- Using the camelCase export name of a pack icon (`"lucide:chartBar"`); pack names are written as in the set
  (`"chart-bar"`). Only the March set accepts both forms.
- Expecting tiny bundles: every name resolved at run time keeps its pack's lookup code. For fixed icons import them.
