`Badge` is a small inline label. It has three jobs: a **status** in a colour tone ("Active", "Draft", "Failed"), a
**dot badge** with a coloured dot before the text (still or pulsing, for "Live" or "Online"), and a **count badge**
that shows a number such as unread messages, hides itself at zero and caps large numbers at "99+". Give it
`onClick` and the same look becomes a real button, for a filter chip-like toggle or a clickable version tag.

## When to use

- A short status or category next to a title, in a table cell or a list row: **Badge**.
- A number of new or unread things on an icon, a tab or a menu item: **Badge** with `count` (and `size="xs"` on a
  corner).
- Only a coloured dot with no text (an online indicator on an avatar): **StatusDot**.
- A removable tag, or a filter people switch on and off as part of a form: **Chip**.
- A message that explains something: **Alert** or **Notice**, not a badge.

## How it works

`Badge` runs once. What it returns depends on the props it sees when it is created:

- **Count badge** (`count` is given, even as a signal): it returns a reactive part that renders a
  `<span class="m-badge m-badge-count">` with the number formatted by `countLabel` (or your `format`), and renders
  nothing while the count is 0 (unless `showZero`). The tone defaults to `danger`. Children are not used.
- **Text badge** (no `count`): a `<span class="m-badge">` with the children, in tone `neutral` unless you set `tone`.
  `dot={true}` adds the built-in dot (a StatusDot); `dot={node}` puts your own mark (an icon) there. `pulse` draws the
  built-in dot pulsing (`true` or `"ring"`: a breathing ring, `"blink"`: blinking) even without `dot`.
- **Clickable** (`onClick` is given): the element is a `<button type="button">` instead of a `<span>`, with focus
  ring and hover; `pressed` makes it a toggle and `disabled` turns it off.

`tone`, `pressed`, `disabled`, `ariaLabel` and `label` may be signals; `onClick` and `count` versus no `count` are
decided once.

## Props

- `tone` — `"neutral"` (default; `"danger"` for a count), `"primary"`, `"info"`, `"success"`, `"warn"` or `"danger"`.
  For any other theme colour, use the common prop `m:color` instead.
- `variant` — `"soft"` (default, a tinted background) or `"solid"` (the tone's full colour with contrasting text; a
  count that must stand out).
- `size` — `"md"` (default) or `"xs"`, the mini badge for the corner of an icon button, a tab or a rail item.
- `children` — the text or content of a text badge.
- `dot` — `true` for the built-in dot, or a node used as the mark.
- `dotColor` — theme colour token of the built-in dot. Default: the tone's text colour.
- `pulse` — `true` / `"ring"` or `"blink"`: the built-in dot pulses. It stops under reduced motion.
- `count` — the number for a count badge (live). `null` / non-numbers count as 0.
- `max` — the largest number shown before `max+`. Default 99.
- `showZero` — keep a count badge visible at 0.
- `label` — words after the number for screen readers: `label="unread"` makes the accessible name "7 unread".
- `format` — `(n, max) => content` to write the number yourself ("1k+"). Default: `countLabel`.
- `onClick` — makes the badge a button; receives the `MouseEvent`.
- `pressed` — clickable badge: `true` / `false` sets `aria-pressed` and the pressed look; unset is a plain button.
- `disabled` — clickable badge: cannot be pressed.
- `ariaLabel` — accessible name when the visible text alone does not say enough ("str" → "Type: string. Change").
- `class` — extra classes.

## Events

`onClick(event)` — only for a clickable badge. Enter and Space press it too, like any button.

## Example

```tsx
import { Badge } from "march/data";
import { If } from "march";

function InboxHeader(props: { unread: () => number; live: () => boolean }) {
  let $onlyUnread = false;
  return <header class="inbox-head">
    <h2>Inbox</h2>
    {/* hidden at 0, "99+" above 99, read as "12 unread" */}
    <Badge count={props.unread} label="unread" variant="solid" />
    {/* a status with a pulsing dot, only while live */}
    <If when={props.live}><Badge tone="success" pulse>Live</Badge></If>
    {/* a toggle: the same look as a button with aria-pressed */}
    <Badge tone="info" pressed={$onlyUnread} onClick={() => { $onlyUnread = !$onlyUnread; }}>Unread only</Badge>
  </header>;
}
```

## Accessibility and keyboard

A text badge is plain text and is read as part of the sentence around it. A count badge with `label` is read as "7
unread" instead of a bare number; give one whenever the number has no visible context. The dot is decorative. With
`onClick` the badge is a native button: Tab reaches it, Enter and Space press it, the focus ring shows, and `pressed`
sets `aria-pressed`.

## Common mistakes

- Writing the count as children (`<Badge>{n}</Badge>`): it will not hide at 0 nor cap at 99+. Use `count`.
- Switching a badge between count and text, or adding `onClick` later: those are chosen once. Render a different
  Badge instead (for example inside `<If>`).
- Relying on colour alone ("red means failed"): the text should say the status.
- Making many badges clickable in a dense table: a clickable badge looks like a label; prefer a Button or a Chip when
  the action matters.
