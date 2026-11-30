`Chip` is a small rounded pill with a short label. One component covers three common jobs, and which one you get depends
on the props you pass:

1. a **static label** (a tag on a post, a category, a status word): only children, maybe `icon` and `tone`;
2. a **toggle**, typically a filter you switch on and off above a list: `selected` and / or `onClick` make the chip a
   real button with `aria-pressed`, and a tick replaces its icon while it is selected;
3. a **removable tag** (recipients in an email field, chosen filters): `onRemove` adds a small × button with its own
   accessible name.

A toggle can also be removable: the two buttons sit side by side inside one pill.

## When to use

- Short, scannable labels or filters inside a list, a toolbar or a form: **Chip**.
- A count or status dot attached to another element ("3", "New"): **Badge**.
- A real action ("Save", "Add filter"): **Button** (with `shape="pill"` if you want the rounded look).
- Exactly one choice among a few options: **Segmented**; chips are independent on / off switches.

## How it works

`Chip` runs once. It decides its structure at creation from what you passed:

- With neither `selected` nor `onClick`: a `<span class="m-chip2">` with the icon and the label. Nothing is
  interactive.
- With `selected` or `onClick`: the outer `<span>` contains a `<button type="button" class="m-chip2-hit">` that wraps
  the icon and label. When `selected` is given (even `false`), the button has `aria-pressed="true"` / `"false"` and the
  chip gets the `is-selected` look (accent-tinted). Clicking calls `onClick(event)`; the chip does **not** flip
  `selected` itself: you change your signal in `onClick`.
- While selected, the leading icon is replaced by a tick (`selectedIcon`).
- With `onRemove`: an extra `IconButton` (size `xs`, round) after the label; pressing it calls `onRemove()` and stops
  the click from reaching the chip's own button.

The label is drawn with `OverflowText`: it never wraps; when it is too long it is cut and scrolls into view on hover and
focus. `tone`, `selected` and `class` are reactive; `size` and the choice between static and toggle are read once.

## Props

- `children` — the label.
- `tone` — colour family: `"neutral"` (default, surface with a border), `"primary"`, `"success"`, `"warn"`, `"danger"`,
  `"info"` (a soft tint of that colour, with matching text and border). Reactive.
- `size` — `"sm"` (1.375rem high, smaller text) or `"md"` (default, 1.75rem).
- `icon` — leading icon: an icon from `march/icons`, a name or a node.
- `selected` — on / off state of a toggle chip (boolean or signal). Giving it makes the chip a toggle button with
  `aria-pressed`.
- `onClick(e)` — called when the chip is pressed. Giving it makes the chip a button.
- `selectedIcon` — what replaces `icon` while selected: `true` / unset (a tick), `false` (keep `icon`), or your own
  icon / node.
- `onRemove()` — adds the remove button and is called when it is pressed.
- `removeLabel` — accessible name of the remove button. Default "Remove" (translated). Say what is removed
  (`removeLabel={`Remove ${tag}`}`) when several chips are on screen.
- `removeIcon` — icon of the remove button. Default: ×.
- `class` — extra classes on the outer span. `m:color` sets the accent used by the selected look and `tone="primary"`.

## Example

```tsx
import { For } from "march";
import { Chip } from "march/ui";
import { tag } from "march/icons";

function IssueFilters(props: { labels: string[] }) {
  let $active: string[] = [];
  let $tags = ["bug", "ui"];
  const toggle = (name: string) => {
    $active = $active.includes(name) ? $active.filter((x) => x !== name) : [...$active, name];
  };
  return <div class="filters">
    {/* toggle chips: aria-pressed follows the signal */}
    <For each={props.labels}>{(name) =>
      <Chip selected={$active.includes(name())} onClick={() => toggle(name())}>{name()}</Chip>}
    </For>
    {/* removable tags */}
    <For each={$tags}>{(t) =>
      <Chip icon={tag} tone="primary" removeLabel={`Remove ${t()}`}
        onRemove={() => { $tags = $tags.filter((x) => x !== t()); }}>{t()}</Chip>}
    </For>
  </div>;
}
```

## Accessibility and keyboard

A toggle chip is a native button: Tab reaches it, Enter and Space press it, and screen readers announce "pressed" /
"not pressed" from `aria-pressed`. The remove button is a separate Tab stop with its own name. A static chip is plain
text and not focusable. Long labels do not wrap; `OverflowText` scrolls them on hover and focus (with reduced motion
the end fades instead).

## Common mistakes

- Expecting the chip to toggle on its own: `selected` is your state; flip it in `onClick`.
- Giving only `onClick` for an on / off filter: without `selected` there is no `aria-pressed`, so the state is not
  announced. Pass `selected` too.
- Leaving `removeLabel` as "Remove" on a row of chips: every remove button then has the same name.
- Passing `title` or `data-*` to Chip: it does not forward unknown attributes; wrap it or use `class`.
