`COLOR_TOKENS` is the list of colour names a component's `color` prop accepts: `"primary"`, `"info"`, `"success"`, `"warn"`, `"danger"`, `"special"`, `"warning"` (same as `warn`), `"neutral"`, `"brand-orange"`, `"brand-blue"`, `"brand-green"`, `"brand-purple"`, `"brand-gold"`, `"brand-pink"`, `"gold"` and `"cat-1"` … `"cat-8"`. They are names of theme colours, never raw CSS colours. The type `ColorToken` is the union of these strings.

## When to use

- Validate or list the colours your own component allows: `COLOR_TOKENS.includes(x)`, or build a colour dropdown from it.
- Type a prop: `color?: ColorToken` gives your users the same autocomplete the built-in components have.
- To colour something in app code you do not need the list: write `<Badge color="success">` or `m:color="brand-blue"` and the component does the rest.

## How it works

A component with a `color` prop writes the value to a `data-m-color` attribute (`colorAttr`), and the stylesheet maps each name to a theme variable: `primary` → `--m-primary`, `warning` → `--m-warn`, `neutral` → `--m-text-2`, `gold` → `--m-brand-gold` (falling back to `--m-cat-6`), `brand-blue` → `--m-brand-blue` (falling back to `--m-cat-2`), `cat-3` → `--m-cat-3`. Because the colour is looked up in the active theme, switching the theme recolours everything with no code change, and a raw value such as `"#ff0000"` is deliberately not allowed: it would ignore dark mode and contrast rules.

The `brand-*` names resolve to the theme's `brand` colours (the built-in `hadi` theme defines seven); a theme without them falls back to its categorical palette. `cat-1` … `cat-8` are the eight categorical colours every theme must define.

## Example

```tsx
import { COLOR_TOKENS, type ColorToken } from "march/theme";
import { Badge } from "march/ui";

// Accept only names the theme system knows; fall back to "primary" for anything else.
export const safeColor = (c: string): ColorToken => (COLOR_TOKENS as readonly string[]).includes(c) ? (c as ColorToken) : "primary";

// A tag editor's colour choices come straight from the list.
export const choices = COLOR_TOKENS.filter((c) => c.startsWith("brand-"));

export const Status = () => <Badge color="success">Paid</Badge>;
```

## Common mistakes

- Passing a hex or `rgb()` colour: it is not in the list and the component ignores it. Define the colour in a theme (`brand`) and use its name.
- Expecting `"neutral"` to be grey: it is the theme's secondary text colour.
