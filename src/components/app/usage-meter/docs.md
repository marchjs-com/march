# UsageMeter

How much of a quota is used. One or several resources (storage, API calls, seats, tokens), each a bar (Progress) or a
ring (ProgressRing); a resource with `parts` is one stacked bar with a legend (photos · videos · files). Used and limit
in bytes or counts, the tone turns warn and then danger past the thresholds (the bar, the numbers and a badge), what is
left or how far over, a "Resets in 3 days" line and an upgrade button. Values glide to new numbers on a spring, so a
refresh reads as a change, not a jump.

```tsx
<UsageMeter label="Storage" used={8.4e9} limit={10e9} format="bytes" resetsAt={nextMonth} onUpgrade={openPlans} />
<UsageMeter title="This month" items={[
  { id: "api", label: "API calls", used: 41200, limit: 50000 },
  { id: "seats", label: "Seats", used: 9, limit: 10, format: "number" },
  { id: "files", label: "Files", used: 6.1e9, limit: 10e9, format: "bytes", parts: [
    { label: "Photos", value: 3.2e9 }, { label: "Videos", value: 2.4e9 }, { label: "Other", value: 0.5e9 } ] },
]} upgrade="warn" onUpgrade={openPlans} />
<UsageMeter variant="ring" size="sm" label="Tokens" used={$tokens} limit={200000} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `items` | `{ id, label, used, limit, parts, icon, format, color }[]` / accessor | — | several resources, each with its own bar |
| `label` / `used` / `limit` / `parts` / `icon` | | — | one resource without `items` (`limit` `null` / `Infinity`: unlimited) |
| `title` | node / accessor | — | heading of the meter, also its accessible name |
| `format` | `bytes` `count` `number` / `(n) => text` | `count` | 1.2 GB, 12K, 12,000 |
| `thresholds` | `[warn, danger]` percent | `[75, 90]` | |
| `variant` | `bar` `ring` | `bar` | a ring does not split parts |
| `size` | `sm` `md` `lg` | `md` | |
| `showPercent` | boolean | — | the percentage beside the numbers |
| `legend` | boolean | `true` | the legend of a stacked bar |
| `remaining` | boolean | `true` | "3 GB left" / "Over by 1 GB" |
| `resetsAt` | Date / epoch ms / ISO | — | "Resets in 3 days" at the foot |
| `onUpgrade` | `() => void` | — | shows the upgrade button |
| `upgrade` | `always` `warn` `danger` `false` | `always` | when the upgrade button shows |
| `onLevel` | `(level, item) => void` | — | when a resource changes level |
| `color` | theme token | the accent | bars at the ok level |
| `labels` | `{ of(used, limit), left(x), over(x), unlimited, resets(when), warn, danger, full, upgrade }` | translated | every text |
| `badge` | `false` / `(level, item) => node` | the level badge | |
| `motion` | `false` `"none"` / `{ stiffness, damping, badge }` | spring | |
| `class` | class | — | |

Also exported: `formatUsage(n, format)` and `usageLevel(percent, thresholds)`.

## Accessibility

The meter is a `group` named by its title ("Usage" by default). Each resource is a `meter` named by its label with
`aria-valuenow`, `aria-valuemax` and a spoken value ("8.4 GB of 10 GB, 84 percent, warning"), throttled so a live
counter is not read out on every tick; the drawn numbers under it are `aria-hidden` (the meter says them). The tone is
never the only sign: the badge writes the level and the line under the bar says what is left or how far over.

## Motion

On the motion engine (`track`, a spring per resource): bars, rings and numbers glide to new values, the badge pops when
the level changes. `motion={false}` / `"none"` or reduced motion jump to the new values; `{ stiffness, damping }`
tunes the spring, `{ badge: false }` keeps the badge still.

## Composed of

Progress, ProgressRing, Badge, Button, StatusDot, PanelHeader
