# ToolRail

The tool picker of an editor: crop, adjust, filters, brush… A toolbar of toggle buttons where one tool is active; a
pill glides to it. Each tool can carry a shortcut (it picks the tool from anywhere on the page, never while typing in
a field) and a badge. The names sit in tooltips (default), under the icons, or fly out beside the rail while the
pointer is over it.

```tsx
const TOOLS = [
  { id: "crop", label: "Kırp", icon: crop, shortcut: "c" },
  { id: "adjust", label: "Ayarla", icon: sliders, shortcut: "a" },
  { id: "filters", label: "Filtreler", icon: sun, shortcut: "f", badge: "Yeni" },
]
<ToolRail tools={TOOLS} bind:value={$tool} />
<ToolRail tools={TOOLS} bind:value={$tool} orientation="horizontal" labelMode="show" />   // a phone's bottom bar
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `tools` | `{ id, label, icon, shortcut, badge, disabled }[]` (or an accessor) | — | |
| `value` / `bind:value` | string | — | the active tool |
| `onChange` | `(id) => void` | — | |
| `orientation` | `"vertical" \| "horizontal"` | `"vertical"` | |
| `labelMode` | `"hide" \| "show" \| "hover"` | `"hide"` | names in tooltips, under the icons, or flying out on hover |
| `labels` | `{ rail }` | — | own texts (`rail`: the rail's name; `label` wins over it) |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` | |
| `label` | string | "Tools" | the rail's accessible name |
| `shortcuts` | boolean | `true` | the tools' keys work from anywhere |
| `indicator` | boolean | `true` | the gliding pill (without it the active tool is filled) |
| `motion` | boolean | `true` | `false`: the pill jumps, names appear without motion |
| `class` | class value | — | on the rail (`m-rail`) |

## Accessibility

`role="toolbar"` with `aria-orientation`; each tool is a button with `aria-pressed`, its name includes the shortcut
("Crop (C)") and `aria-keyshortcuts` carries it. One Tab stop: arrows move along the rail (← → mirrored in right to
left), Home / End jump to the ends, disabled tools are skipped; Enter / Space pick.

## Composed of

IconButton (each tool), Tooltip (names while hidden), Badge (the corner mark); `roving()`, `labelWithKey()`,
`slidingIndicator()` and `observeSize()` from the shared forms.
