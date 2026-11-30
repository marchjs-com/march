`StoryRing` is a person's avatar inside a coloured ring that says whether they have stories to watch: a bright sweep of
the brand colours for new stories, a thin grey line when everything has been seen, a green ring for a close-friends
story, or no ring at all. With `onClick` it becomes the button that opens their stories, and while those load the ring
turns. A row of StoryRings with names under them is the familiar story tray at the top of a feed.

## When to use

- The entry point to a person's (or a page's) stories, alone or in a tray: **StoryRing**.
- An avatar with no story state: **Avatar**.
- Watching the stories after the ring was pressed: **StoryViewer**, with **StoryProgress** for the bars.
- A status dot on an avatar (online, busy): **StatusDot** next to an Avatar; the ring is about stories, not presence.

## How it works

`StoryRing` runs once. Without `onClick` it returns `<span class="m-sring" role="img">`; with `onClick` it returns a
`<button class="m-sring">`. Inside: a frame holding the ring, the avatar and the optional + badge, then the optional
label under it.

- The ring is a CSS conic gradient cut to a band: `state="new"` (default) sweeps orange, blue, green, purple and pink;
  `"seen"` is a thinner line in the border colour; `"close"` is the green of close friends; `"none"` hides the ring and
  lets the avatar fill the frame. With `m:color`, `new` and `close` rings use that one colour instead.
- The avatar is an **Avatar** made from `name` and `src` (initials when there is no image), or your own `avatar` node
  (a logo, an image).
- `add` shows a small round + badge on the bottom-end corner (a **CornerMark** in brand orange): "add to your story".
- `loading` spins the ring on the motion engine (1.1 s per turn) until it turns false; the spin is cancelled when the
  component is removed. It is marked essential, so it still runs with reduced motion, as the only sign of loading.
- Sizes: `sm` 40 px, `md` 58 px (default), `lg` 88 px; the band and the gap scale with them.
- The `label` under the ring is cut with an ellipsis to the ring's width (plus a little), in bold for new stories and
  regular for seen ones.

## Props

- `name` (required) — the person's name: avatar initials and accessible name.
- `src` — avatar image address.
- `state` — `"new"` (default), `"seen"`, `"close"`, `"none"`.
- `size` — `"sm"`, `"md"` (default), `"lg"`.
- `label` — text under the ring (usually the user name in a tray).
- `add` — `true` shows the + badge (your own ring). `addIcon` replaces the + with your own icon or node.
- `loading` — `true` turns the ring and sets `aria-busy` on the button.
- `onClick` — `(event) => void`; makes the ring a button.
- `ariaLabel` — your own accessible name. Default: "Deniz, new story" (`new` and `close`), "Deniz, story seen"
  (`seen`), or just the name (`none`).
- `avatar` — your own node in place of the Avatar.
- `class` — extra classes on the root.

## Example

```tsx
import { StoryRing } from "march/ui";
import { For } from "march";

interface Person { id: string; name: string; handle: string; photo?: string; seen: boolean; closeFriend: boolean }

function StoryTray(props: { me: Person; people: Person[]; open: (id: string) => Promise<void>; add: () => void }) {
  let $loading = null as string | null;
  const open = async (id: string) => {
    $loading = id;                          // the ring turns while the stories load
    try { await props.open(id); } finally { $loading = null; }
  };
  return <nav class="story-tray" aria-label="Stories">
    <StoryRing name={props.me.name} src={props.me.photo} state="none" add label="Your story" onClick={props.add} />
    <For each={props.people} key="id">{(p) =>
      <StoryRing name={p().name} src={p().photo} label={p().handle}
        state={p().seen ? "seen" : p().closeFriend ? "close" : "new"}
        loading={$loading === p().id} onClick={() => open(p().id)} />}
    </For>
  </nav>;
}
```

## Accessibility and keyboard

With `onClick` it is a native button (Tab, Enter, Space) whose name includes the state, "Deniz, new story", and
`aria-busy="true"` while loading. Without `onClick` it is an image with the same name. That name replaces the content:
the ring, the inner avatar, the + badge and the `label` text under the ring are not read separately. So when the label
says something the name does not (a handle, "Your story"), put it into `ariaLabel` (e.g. "Add to your story").

## Common mistakes

- Expecting a `color` prop: use the common prop `m:color="brand-purple"` to recolour a new / close ring.
- Using `state="close"` and expecting the name to mention close friends: the default name is the same as for `new`;
  pass `ariaLabel` if it matters.
- Leaving `loading` on after the stories opened (or failed): the ring keeps turning. Clear it in `finally`.
- Making the + badge a separate action inside the button: the badge is decorative; the whole ring has one action.
