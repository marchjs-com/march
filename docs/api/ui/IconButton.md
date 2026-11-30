`IconButton` is a square (or round) button that shows only an icon: the × that closes a dialog, the ⋯ that opens a row
menu, the heart under a post, the bell in a header. Because there is no visible text, a screen reader would have
nothing to say about it, so IconButton **requires a name**: the `label` prop becomes its `aria-label` and, by default,
its native tooltip (`title`). If you forget both `label` and `aria-label`, it throws an error while you develop instead
of shipping an unnamed control.

## When to use

- A control that is clear from its icon alone, usually in toolbars, headers, cards and table rows: **IconButton**.
- An icon plus a word or a number ("♥ 12", "+ New"): **Button** with `icon` (and `variant="ghost"`,
  `shape="pill"` for a like count).
- An icon that copies something: **CopyButton** with `iconOnly`. Undo / redo pair: **UndoRedo**.
- An icon that opens a menu: **Menu** with `icon` (it draws an IconButton trigger with the right ARIA).

## How it works

`IconButton` runs once and returns a `<button type="button" class="m-icon-btn">` (or a link with `href`). Its size is
the theme's control height, so the hit area stays comfortable even though the glyph is small. Props that can change
(`label`, `title`, `variant`, `size`, `shape`, `pressed`, `inverse`, `class`, `icon`) accept values or accessors, and
only the affected class or attribute updates.

- `aria-label` is `label` (or the `aria-label` you passed when there is no `label`).
- `title` is `label` by default, so hovering shows a native tooltip. Turn it off with `title={false}` when the button
  already sits inside a `Tooltip`, or give your own text.
- `pressed` makes a toggle: `aria-pressed="true"` / `"false"` and the shared pressed look (`is-pressed`). Leave it
  out for an ordinary button; then no `aria-pressed` is written by IconButton (one you pass yourself is kept).
- `href` draws a link with the same look (the router's `Link` inside the app, a plain `<a>` for `https://…`).
- `children` are drawn after the icon. A count `Badge` placed there sits on the button's top corner.
- Any attribute it does not know (`onClick`, `on:click`, `disabled`, `aria-expanded`, `data-*`) goes to the element.

## Props

- `label` — required (or `aria-label`). Accessible name and default tooltip. String or accessor.
- `icon` — the icon: an icon object from `march/icons`, an icon name, or a node (text like `"✕"` works too).
- `size` — `"xs"` (1.5rem, for dense rows), `"sm"`, `"md"` (default) or `"lg"` (the theme's control heights).
- `variant` — unset: a quiet icon that gets a soft background on hover. `"danger"`: red icon. `"solid"`: filled with
  the accent colour (`m:color`, default the theme primary). `"raised"`: surface, border and shadow, for a floating
  button over content.
- `shape` — `"round"` makes it a circle.
- `pressed` — `true` / `false` (or a signal) for a toggle button; unset for a plain one.
- `inverse` — for use on dark media (a photo, a video, a dark scrim): light icon, light hover and a light focus ring;
  with `raised`, a light disc with a dark icon.
- `href` — renders a link that looks like the button.
- `title` — the native tooltip: the label by default, your own string, or `false` for none.
- `aria-label` — the name when you do not want a `label` (then there is no default tooltip).
- `class` — extra classes. `m:color` tints the icon (and the fill of `solid`).
- `children` — content after the icon, e.g. `<Badge count={3} />`.

## Events

Pass `onClick={fn}` or `on:click={fn}`; the handler receives the `MouseEvent`. Enter and Space fire `click` too.

## Example

```tsx
import { IconButton, Badge } from "march/ui";
import { x, bell, pin, arrowUp } from "march/icons";

function PhotoCard(props: { unread: number; onClose: () => void }) {
  let $pinned = false;
  return <figure class="photo">
    {/* on a photo: light icon and focus ring */}
    <IconButton icon={x} label="Close" inverse on:click={props.onClose} />
    {/* a toggle with aria-pressed */}
    <IconButton icon={pin} label="Pin photo" size="sm" pressed={$pinned} on:click={() => { $pinned = !$pinned; }} />
    {/* a count badge sits on the corner */}
    <IconButton icon={bell} label={`Notifications (${props.unread})`}>
      <Badge count={props.unread} />
    </IconButton>
    <IconButton icon={arrowUp} label="Back to top" variant="raised" shape="round" />
  </figure>;
}
```

## Accessibility and keyboard

Always named: `label` (or `aria-label`) is required and becomes the accessible name; the default `title` gives sighted
mouse users the same word. It is a native button: focusable, Enter and Space activate it, the focus ring shows on
keyboard focus (light with `inverse`). `aria-pressed` appears only for toggles, and not on a link. Keep `xs` for dense
rows where targets are already spaced apart; the default size meets common touch target guidance better.

## Common mistakes

- Using the icon's own name as the label (`label="X"`, `label="Trash"`): name the action ("Close", "Delete draft").
- Giving `title={false}` without a surrounding `Tooltip`: mouse users then get no hint at all.
- Putting `disabled` on an IconButton with `href`: links cannot be disabled; remove the `href` instead.
- Wrapping it to add a label next to the icon: use `Button` with `icon`, which is made for icon plus text.
