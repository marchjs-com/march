`isIconDef(x)` answers one question: is this value an icon object made by `defineIcon` (or one of the icons exported by
`march/icons`)? It returns `true` or `false` and, in TypeScript, narrows the value to `IconDef`. Components that accept
"an icon or something else" use it to decide how to draw the value they were given.

## When to use

- Your own component takes an `icon` prop that may be an icon object, a text (an emoji), a node or nothing, and you need
  to branch on it.
- Validating data (for example an icon read from a config or a plugin) before passing it to `<Icon of={…}>`.
- When the prop is always an icon, skip the check and type it as `IconDef`.

## How it works

It is a structural check, not an `instanceof`: the value must be a non-null object whose `d` is an array and whose `name`
is a string. Any object of that shape passes, including one you wrote by hand without `defineIcon`; the shapes inside
`d` are not inspected. Nothing is read from the DOM and it never throws.

## Parameters

- `x` — any value.

## Returns

`boolean`, typed as the guard `x is IconDef`.

## Example

```tsx
import { isIconDef, Icon, users } from "march/icons";

// a component that takes an icon, an emoji or a node
function Badge(props: { icon?: unknown; children?: unknown }) {
  const mark = () => {
    const i = props.icon;
    if (isIconDef(i)) return <Icon of={i} />;      // an icon object
    if (typeof i === "string") return <span>{i}</span>; // an emoji or short text
    return i as Node | null;                         // anything else is passed through
  };
  return <span class="badge">{mark()}{props.children}</span>;
}

// <Badge icon={users}>Team</Badge>   <Badge icon="🔥">Hot</Badge>
```

## Common mistakes

- Using it on an icon name such as `"chevron-down"`: a string is not an icon object, so the result is `false`. Resolve
  names with `icon()` from `march/icons/packs`.
- Assuming `true` means the icon draws something: a definition with an empty `d` still passes.
