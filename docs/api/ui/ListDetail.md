`ListDetail` is the classic "master / detail" layout: a list on one side, the details of the selected item on the other
(an inbox and the open message, users and their profile). On a wide screen both show side by side; on a narrow one (768 px or less)
only one shows at a time, the list until something is selected and then the detail with a Back button. You give it the
two panes and the selection; it does the arranging.

## When to use

- Any "pick from a list, see more" screen that must also work on a phone.
- A whole page frame with a title, tabs and actions: wrap the ListDetail in a **Page**.
- Two panes the person can resize or fold away: use **DockLayout** or **Splitter**.
- A list whose rows open a dialog or a new route instead: you do not need it.

## How it works

It is a `<div class="m-ld">` with two children, the list pane and the detail pane (a region labelled "Details" for
assistive technology). The root gets the class `m-ld-has-detail` while `selected` is truthy; the stylesheet uses it to
switch between the panes on narrow screens (on wide ones both are always visible).

- **The list pane** shows `list` as it is.
- **The detail pane** shows, when `selected` is truthy: a Back button (only if you gave `onBack`) and `detail`. If
  `detail` is a function that takes no arguments, it is called each time the pane is shown, so it can read current
  signals (`detail={() => <UserDetail id={$id} />}`). Otherwise it is shown as given.
- **When nothing is selected** the detail pane shows `empty`, or the built-in "Select an item to see its details."
  message.

`selected` can be a value or a function; it only needs to be truthy or falsy, so an id, an object or `null` all work.
The component does not know your list: when a row is clicked you set your own selection signal.

## Props

- `list` — the list pane's content.
- `detail` — the detail pane's content, or a no-argument function returning it.
- `selected` — truthy when an item is selected. On narrow screens this decides which pane shows.
- `onBack` — called by the Back button; the button exists only when you pass this. Typically clears the selection.
- `empty` — what the detail pane shows when nothing is selected (default: a small "Select an item…" message).
- `listLabel` — `aria-label` of the list pane.
- `detailLabel` — `aria-label` of the detail pane (default "Details").
- `class` — extra classes on the root.

## Example

```tsx
import { ListDetail, Button } from "march/ui";

function Inbox(props: { messages: { id: string; subject: string; body: string }[] }) {
  let $id: string | null = null;
  const current = () => props.messages.find((m) => m.id === $id);
  return <ListDetail
    listLabel="Messages"
    selected={$id}
    onBack={() => { $id = null; }}
    list={<ul>
      <For each={props.messages} key="id">{(m) =>
        <li><Button variant="ghost" on:click={() => { $id = m().id; }}>{m().subject}</Button></li>}
      </For>
    </ul>}
    detail={() => <article><h2>{current()?.subject}</h2><p>{current()?.body}</p></article>}
  />;
}
```

## Accessibility and keyboard

The detail pane is a `region` with an accessible name. The Back button is a normal button (Tab, Enter). Moving the focus
into the detail when it opens on a phone is up to you (focus its heading, for example).

## Common mistakes

- Giving `onBack` but never clearing the selection in it: the Back button then appears to do nothing.
- Passing `selected={$id}` where `0` or `""` is a valid id: they are falsy and count as "nothing selected". Use an
  object, or compare explicitly (`selected={$id !== null}`).
- Giving the list a fixed height smaller than its content on phones: the panes are not scroll containers by
  themselves.
