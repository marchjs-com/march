`AvatarGroup` shows the people of one thing as a compact row of overlapping avatars: the attendees of an event, the
members of a project, the people who read a message. You hand it a list of names (or `{ name, src, color }` objects);
it draws the first few as Avatars and folds the rest into one "+N" bubble, so a list of 3 or of 300 people takes the
same small space.

## When to use

- A short visual "who is in this" next to a title, a card or a message: **AvatarGroup**.
- One person: a single **Avatar**.
- The full list of people with names, roles and actions: a real list (`<For>` rows with an Avatar and the name) or a
  **Table**; the group shows faces, not details.
- A story tray where each person can be opened: a row of **StoryRing** buttons.

## How it works

`AvatarGroup` runs once and returns a `<span class="m-avatars" role="group">`. Its inside is one reactive block: when
`names`, `max`, `size`, `color` or `shape` changes, the avatars are drawn again from the new values (the list is short,
so this is cheap).

- The first `max` entries (default 4) become Avatars; a string is a name, an object gives `name`, an optional `src`
  (the photo) and an optional `color`.
- If more people remain, a last Avatar with the text `"+N"` is added (class `m-avatar-more`, a neutral grey). With
  `more={false}` the bubble is left out; with a function `more={(rest) => …}` your content goes inside the bubble.
- Avatars overlap by half a rem with a 2 px ring in the surface colour between them. `spacing="gap"` puts them side by
  side with a small gap instead. The overlap uses logical margins, so it mirrors in right-to-left pages.
- `size`, `shape` and `color` are passed to every Avatar; a person's own `color` wins over the group's.

## Props

- `names` (required) — the people: `string` or `{ name: string; src?: string; color?: ColorToken }` per entry. A plain
  array or an accessor / signal.
- `max` — avatars shown before the bubble. Default `4`.
- `size` — size of every avatar: `"xs"`, `"sm"` (default), `"md"`, `"lg"`, `"xl"`. Note the default is `sm`, one step
  smaller than a single Avatar.
- `label` — the group's accessible name. A string or accessor, or a function of the count `(count) => string`. Default
  "N people" (translated, "N kişi" in Turkish). A function with one parameter is treated as the count form; a function
  with none as an accessor.
- `more` — the "+N" bubble: `true` (default), `false` (none), or `(rest) => content` for your own content.
- `spacing` — `"overlap"` (default) or `"gap"`.
- `color` — one theme colour token for every avatar instead of each name's own colour.
- `shape` — `"circle"` (default) or `"square"` for every avatar.
- `class` — extra classes on the root.

## Example

```tsx
import { AvatarGroup } from "march/ui";

interface Member { id: string; name: string; photo?: string }

function ProjectHeader(props: { title: string; members: Member[] }) {
  // the group takes names or { name, src } objects
  const people = () => props.members.map((m) => ({ name: m.name, src: m.photo }));
  return <header class="project-head">
    <h2>{props.title}</h2>
    <AvatarGroup names={people} max={5} size="md"
      label={(n) => `${n} members`}
      more={(rest) => <b>{rest}+</b>} />
  </header>;
}
```

## Accessibility and keyboard

The root is `role="group"` with the label ("5 people"), which counts everyone, including those hidden in the bubble.
Each avatar is an image named after its person, and the default bubble is named "+N". Nothing is focusable. If the
group should open the full list, put it inside a Button (and name the button, e.g. "Show all 12 members").

## Common mistakes

- Mutating the array in place (`members.push(x)`): the signal does not see it. Assign a new array
  (`$members = [...$members, x]`).
- Passing `label={() => "Team"}` and expecting the count form, or `label={(n) => …}` and expecting an accessor: the
  number of parameters decides which it is.
- Expecting `max` to also limit the label's count: the label always counts all people.
- Giving `size="md"` to the group and `size="sm"` inside a person object: persons have no own size; set it on the group.
