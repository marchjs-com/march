`HADI_RING` is the default colour list of the ring around BottomNav's Create button: the four brand colours of HADİ,
one per letter of the name: **H**eyecan (orange), **A**ktivite (blue), **D**ostluk (green), **İ**letişim (purple). It is
a plain `readonly string[]` of four CSS colours, each written as `var(--m-brand-…, #fallback)`. That means a theme that
defines its own `--m-brand-orange`, `--m-brand-blue`, `--m-brand-green` and `--m-brand-purple` tokens recolours the ring
automatically, and a page without such a theme still gets the original hex values.

## When to use

You rarely need it. `BottomNav` uses it when you leave `ring` unset. Import it when you want to build on the default,
for example to reorder the colours, drop one, or reuse the same four colours in your own decoration (a progress ring,
a story border) so everything matches the Create button.

## How it works

It is just data: the array is not reactive and not frozen at runtime, so treat it as read-only and copy before changing
(`[...HADI_RING].reverse()`). `BottomNav` turns the list into a conic gradient and repeats the first colour at the end
so the ring closes without a seam. Items in `ring` that are colour tokens (`"brand-orange"`, `"primary"`) are
resolved to the theme's CSS variable; anything else is used as a CSS colour as written.

## Example

```tsx
import { BottomNav, HADI_RING } from "march/ui";

// Same four colours, but starting with blue and turning the other way around the ring
const ring = [...HADI_RING].reverse();

export function Nav(props: { tabs: any[]; tab: string; onTab: (id: string) => void }) {
  return <BottomNav items={props.tabs} value={props.tab} onChange={props.onTab} onCreate={() => {}} ring={ring} />;
}
```

## Common mistakes

- Mutating the exported array (`HADI_RING.push(…)`): it is shared by every BottomNav in the app. Copy it first.
- Passing `HADI_RING` to a component that wants a colour token: it holds CSS `var()` strings, not token names.
- Expecting the ring to appear without a Create button: the ring belongs to the Create button, which exists only when
  `onCreate` or `createActions` is given.
