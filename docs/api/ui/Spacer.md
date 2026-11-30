`Spacer` is an empty element that takes all the free space in a flex row, so everything after it is pushed to the
other end. It is the usual way to put a logo or title on one side of a top bar and the user menu or actions on the
other side, without writing `justify-content` or margins. Because flex layout follows the writing direction, "the
other end" is the right in a left-to-right page and the left in a right-to-left one; nothing needs mirroring.

## When to use

- A bar with a start group and an end group (brand … user menu, title … buttons): put a `Spacer` between them.
- Three groups (start, middle, end): two Spacers, one on each side of the middle group.
- A `PanelHeader`: you do not need one there; its `actions` are already pushed to the end.
- Spacing of a fixed size between items: use the container's `gap` (`<Stack gap={2}>`), not a Spacer.

## How it works

`Spacer()` takes no props and returns `<span class="m-spacer" aria-hidden="true">` with `flex: 1 1 auto`. It only
does something inside a flex container (`Stack`, `Toolbar`, an element with `display: flex`). In a row it grows
horizontally; in a column it grows vertically and pushes the following items to the bottom, which is handy for a
sidebar whose last item (settings, sign out) belongs at the bottom. Several Spacers in one container share the free
space equally. With no free space it is zero wide and changes nothing.

## Example

```tsx
import { Stack, Spacer, Brand, UserMenu, Button } from "march/ui";

function TopBar(props: { user: { name: string }; signOut: () => void }) {
  return <Stack direction="row" align="center" gap={2}>
    <Brand name="Acme" />
    {/* everything after the Spacer goes to the end of the row (mirrored in RTL) */}
    <Spacer />
    <Button variant="ghost" href="/help">Help</Button>
    <UserMenu name={props.user.name} items={[{ label: "Sign out", onSelect: props.signOut }]} />
  </Stack>;
}
```

## Accessibility

The element is decorative: `aria-hidden="true"`, no content, not focusable. The reading and Tab order is the order of
the items in the DOM, unaffected by the Spacer.

## Common mistakes

- Putting it in a container that is not flex (a plain `<div>`): it has no effect.
- Using it to make a fixed gap: it takes all the free space, not a fixed amount.
- Passing props such as `size` or `class`: it accepts none. For a different behaviour, set the container's
  `justify` or give an item `margin-inline-start: auto`.
