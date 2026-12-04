# CaptureButton

The camera's shutter: a round button with a white ring. In "photo" mode a tap takes a photo; "video" starts and stops
recording; "hold" takes a photo on a tap and records while it is held; "burst" fires photo after photo while held.
While recording the inner disc turns into a rounded square, and the ring fills with `progress` (a story's length, a
timer). Every shot squashes the button.

```tsx
<CaptureButton onCapture={shoot} />
<CaptureButton mode="video" recording={$rec} onRecordStart={start} onRecordEnd={stop} />
<CaptureButton mode="hold" progress={$elapsed / 15} onCapture={shoot} onRecordStart={start} onRecordEnd={stop} size="lg" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `mode` | `photo` `video` `hold` `burst` | `photo` | what a press does |
| `recording` | `boolean` / accessor | own state | give it to control recording yourself |
| `progress` | `0–1` / accessor / `null` | `null` | the arc on the ring; `null` hides it |
| `onCapture` | `() => void` | | a photo (a tap; each shot of a burst) |
| `onRecordStart` / `onRecordEnd` | `() => void` | | video tap, hold and release |
| `holdMs` | `number` | `300` | how long a press must last to count as a hold |
| `burstInterval` | `number` | `120` | ms between burst shots |
| `disabled` | `boolean` / accessor | `false` | |
| `size` | `sm` `md` `lg` | `md` | 56, 72 or 88 px |
| `label` | `string` / accessor | "Take photo" / "Record" | accessible name |
| `color` | color token | `danger` | the record disc and the arc (`m:color` works too) |
| `motion` | `false` / `"none"` | | no squash and no morph |
| `class` | class value | | |

## Accessibility

A native `<button>` with a name. In video mode, and while a hold records, it carries `aria-pressed`. Enter acts at
once; Space acts on release, and holding Space past `holdMs` records ("hold") or fires a burst ("burst") until it is
released. Reduced motion (or `motion={false}`): no squash, the morph switches at once.

## Composed of

—
