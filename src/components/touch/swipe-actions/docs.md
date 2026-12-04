# SwipeActions

A row that slides aside to show its actions: swipe toward the end to reveal the `leading` actions at the start edge,
toward the start for the `trailing` ones at the end edge (mirrored in right-to-left text). Release snaps open or closed
by the nearest point and the release velocity; past `fullAt` of the row width a full swipe runs the outermost action:
the others fold away, its colour stretches across the row, a haptic plays and the row slides out. Only one row of a
`group` is open at a time; pressing outside, Escape or a tap on the row closes it.

```tsx
<SwipeActions
  leading={[{ label: "Read", icon: check, onSelect: () => markRead(mail) }]}
  trailing={[{ label: "Delete", icon: trash, destructive: true, onSelect: () => remove(mail) }, { label: "Archive", icon: inbox, onSelect: () => archive(mail) }]}>
  <ListRow title={mail.from} sub={mail.subject} />
</SwipeActions>
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `leading`, `trailing` | `SwipeAction[]` | — | `{ label, icon, color, destructive, disabled, onSelect, keepOpen }`; the first is the outermost |
| `full` | `boolean` / `"leading"` / `"trailing"` | `true` | full swipe runs the outermost action (one side only, or none) |
| `fullAt` | `number` (0.3–0.95) | `0.6` | share of the row width that makes a swipe full |
| `group` | `string` / `false` | `"default"` | rows of a group keep one open at a time |
| `open` | `"leading"` / `"trailing"` / `null` | — | the open side, controlled |
| `onOpenChange` | `(side) => void` | | opened (`"leading"` / `"trailing"`) or closed (`null`) |
| `onAction` | `(side, index) => void` | | after an action ran |
| `haptic` | `boolean` / kind | `true` (`"medium"`) | the haptic of a full swipe (march/behaviors/haptic) |
| `motion` | `boolean` / `{ duration, easing }` | `true` | snap movement; `false` snaps at once (reduced motion too) |
| `menu` | `boolean` | `true` | the "More actions" menu button (keyboard, screen reader; shown on focus and on mouse hover) |
| `labels` | `{ menu }` | translated | the menu button's name |
| `disabled` | `boolean` / accessor | `false` | no swiping, the actions and the menu do nothing |
| `class`, `children` | | | the row content: a `ListRow`, a card, anything |

Colours: an action's fill is its `color` token (default `primary` for leading, `neutral` for trailing), `danger` when
`destructive`. The row's own background is `--m-swipe-bg` (default `--m-surface`).

## Accessibility

Hidden actions are `inert` until their side is open, then they are ordinary buttons. Every action is also an entry of
the "More actions" menu button (`aria-haspopup="menu"`, arrow keys, Escape), which appears when it has focus, so the
whole feature works without a pointer; destructive actions are marked as danger items. Escape closes an open row.

## Composed of

Button (each action), Menu (the keyboard menu). The swipe behavior (`swipeable`, `rubberBand`, `fling`, `nearest`), the
dismiss behavior (outside press, Escape), the haptic behavior and the motion engine (`play`, transform only).
