`Empty` is what a list, a table, a search result or a whole page shows when there is nothing in it yet. Instead of a
blank area it says what is (not) here and what to do next: an icon in a framed tile, a title ("No projects yet"), a
line of explanation and one or more buttons ("New project"). A good empty state is often the first screen a new user
sees, so it doubles as a short guide.

## When to use

- A collection that has no items (no messages, no results, no files): **Empty**.
- The data is still on its way: **Loader** or **Skeleton**, not Empty. Show Empty only once you know the list is empty.
- The data failed to load: **ErrorBox** (with a Retry button).
- A message that sits above content that does exist ("3 items are hidden by your filter"): **Alert**.
- Tables and the router draw their own empty states with the same `m-empty` look, so an Empty you place yourself
  matches them.

## How it works

`Empty` runs once and returns a `<div class="m-empty">`, a centred column. From top to bottom it contains:

1. The icon, if given. An icon object from `march/icons` or a string (an emoji such as `"📭"`) is placed in an
   **IconTile** (neutral tone, outline style, large; small when `size="sm"`). Any other node (an illustration, an
   `<img>`) is placed as it is, without the tile.
2. The title in a `<p class="m-empty-title">`. Without a `title` prop it says "Nothing here yet", translated to the
   app's locale. `title={false}` leaves the line out. The title may be an accessor and stays live.
3. The children, in `.m-empty-text`: the explanation, one or two sentences.
4. The actions, in `.m-empty-action`, centred and wrapping. Plain nodes are placed as they are; `action()` objects
   become ActionButtons, so the same action (with its permission check and pending state) works here and in menus.

Empty owns no state, timers or listeners. Show it with `<If>` / `<Else>` around the list and it is created and removed
with that branch.

## Props

- `icon` — an icon object, an emoji / short text, or your own node. Leave it out for no icon.
- `title` — the main line: text or an accessor. Default "Nothing here yet" (translated); `false` hides it.
- `children` — the explanation under the title. Say why it is empty and what happens next.
- `action` — the next step: one node, a list of nodes, or `action()` objects.
- `size` — `"md"` (default): generous spacing and a display-font title, for a page or a large panel. `"sm"`: compact
  spacing, a smaller plain title and a small tile, for a sidebar, a dropdown or a popup.
- `class` — extra classes on the root.

## Example

```tsx
import { Empty, Button, action } from "march/ui";
import { inbox, search } from "march/icons";

function ProjectList(props: { projects: { id: string; name: string }[]; query: string; clear: () => void }) {
  // an action() object: rendered as a button, its permission rule and pending state included
  const create = action("New project", async () => { /* open the create dialog */ });
  return <If when={props.projects.length > 0}>
    <ul><For each={props.projects} key="id">{(p) => <li>{p().name}</li>}</For></ul>
    <Else>
      <If when={props.query}>
        {/* a search with no result: compact, with a way back */}
        <Empty size="sm" icon={search} title={`No project matches "${props.query}"`}
          action={<Button variant="ghost" size="sm" on:click={props.clear}>Clear search</Button>} />
        <Else>
          {/* the first visit: explain and offer the first step */}
          <Empty icon={inbox} title="No projects yet" action={[create]}>
            Projects keep your files, tasks and people together. Create one to get started.
          </Empty>
        </Else>
      </If>
    </Else>
  </If>;
}
```

## Accessibility and keyboard

Empty is plain content in the reading order: the title is a paragraph (not a heading, so it does not disturb the
page outline; wrap it yourself if your page needs a heading there), an icon or emoji in the tile is decorative
(`aria-hidden`; your own node
is placed as it is, so give an `<img>` an empty `alt` when it is decoration) and the
actions are ordinary buttons reachable with Tab. It is not a live region: if the list becomes empty while the person
is working (after a delete), announce that with `announce()` from `march/managers` or a **LiveStatus**.

## Common mistakes

- Showing Empty while data is loading: people read "No projects yet" and leave. Check the loading state first.
- Writing only "No data": say what kind of thing is missing and what to do next, and add the action.
- Passing an icon name string such as `"inbox"`: a string is shown as text (it is meant for emoji). Import the icon
  object from `march/icons` instead.
- Changing `size` later through a signal: the class follows, but the icon tile keeps the size it was created with.
