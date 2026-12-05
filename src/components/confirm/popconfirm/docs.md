# Popconfirm

A small confirm popover beside the button it guards: "Delete this comment?" with Cancel and Delete. Lighter than a
dialog for an action on one row or one item, and it keeps the person where they were. The trigger is the child (or the
`trigger` prop); the panel is a Popover, so placement and flipping, the layer, an outside press and Escape (both cancel)
and focus moving in and back to the trigger all come from it. Confirm runs `onConfirm`: a promise keeps the panel open
and busy, then closes it, or shows the error and stays open for another try.

```tsx
import { Popconfirm } from "march/confirm";
import { IconButton } from "march/ui";

<Popconfirm tone="danger" title="Delete this comment?" description="Replies stay under the thread."
  onConfirm={() => api.removeComment(comment.id)}>
  <IconButton icon="lucide:trash-2" label="Delete comment" />
</Popconfirm>
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `title` | text / node | "Are you sure?" | the question |
| `description` | text / node | | a line under it |
| `children` / `trigger` | node · text | | what opens it (text becomes a Button) |
| `onConfirm` | `() => unknown \| Promise` | | Confirm; a promise keeps it open and busy, then closes it or shows the error |
| `onCancel` | `(why) => void` | | closed without confirming: `cancel`, `escape`, `outside` |
| `tone` | colour token | `primary` | `danger`: a red Delete button, Cancel focused first, ⚠ icon |
| `placement` | Popover placement | `top` | flips when there is no room |
| `icon` | `true` · `false` · icon | ⚠ / ? | before the question |
| `focus` | `confirm` · `cancel` | by tone | which button gets focus when it opens |
| `open`, `setOpen` | `boolean` | own | controlled open state (`bind:open`) |
| `disabled` | `boolean` | | the trigger does not open it |
| `labels` | `{ title, confirm, cancel, error }` | translated | every text; `error(e)` |
| `motion` | `scale` · `fade` · `rise` · `none` · `false` | `scale` | the panel's entrance |
| `class`, `panelClass` | | | the wrapper around the trigger, the panel |

## Accessibility

The trigger gets `aria-haspopup="dialog"`, `aria-expanded` and `aria-controls` (Popover). The panel is a non-modal
`dialog` named by the question and described by the line under it. When it opens, focus goes to Cancel for a
destructive action (so Enter never deletes by accident) and to Confirm otherwise; Tab moves between the two buttons.
Escape closes it and returns focus to the trigger, as does Cancel and a successful Confirm. While `onConfirm` runs,
Confirm is busy (`aria-busy`), Cancel is disabled and an outside press does not close it; a failure is said by a
`role="alert"` line. With `motion={false}` the panel appears without an entrance.

## Composed of

Popover (the panel, its placement, dismissal and focus), Button (Cancel and Confirm).
