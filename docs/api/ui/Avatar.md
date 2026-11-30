`Avatar` is the small round picture that stands for a person (or a team, a bot, a guest) next to their name: in a
comment, a member list, a chat header. Give it the person's `name` and, when you have one, an image address in `src`.
While the image loads, when there is no image, or when the address is broken, the avatar shows the person's initials
("Ada Lovelace" → "AL") on a colour picked from the name, so a row of people without photos still looks varied and the
same person always gets the same colour on every page.

## When to use

- One person's picture or initials: **Avatar**.
- Several people of one thing (attendees, members, readers) side by side with a "+N" for the rest: **AvatarGroup**,
  which draws Avatars for you.
- A person's picture inside the story ring of a story tray: **StoryRing** (it contains an Avatar).
- A plain photo that is not a person (a product, a cover image): **Picture** or an `<img>`; Avatar always crops to a
  circle or rounded square and falls back to letters.
- Only the letters as a string (for a tooltip, a file name, your own drawing): the **initials()** helper.

## How it works

`Avatar` runs once and returns a `<span class="m-avatar">`. Every prop that can change (`name`, `src`, `size`, `text`,
`color`, `shape`, `label`) takes a plain value or an accessor / signal, and only the affected class, attribute or inner
content updates.

- What is drawn inside, in order of priority: your `children`; otherwise the image when `src` is set and has not failed;
  otherwise `text`; otherwise `icon`; otherwise the initials of `name` (`"?"` when there is no name).
- The image is an `<img alt="">` with `loading="lazy"` by default. If it fires `error`, the avatar switches to the
  letters for good (it remembers the failure for the life of the component).
- The background colour comes from a hash of the name: one of eight theme category colours (`--m-cat-1` …
  `--m-cat-8`), drawn as a soft gradient. Give `color` (a theme colour token such as `"brand-orange"` or `"neutral"`)
  and that one colour is used instead, written as `data-m-color` on the root.
- Sizes are fixed steps: `xs` 20 px, `sm` 28 px, `md` 36 px (default), `lg` 56 px, `xl` 80 px; the letters scale with
  them.

## Props

- `name` — the person's name. It gives the initials, the colour and (unless `label` is set) the accessible name.
- `src` — image address. Empty / `null` shows the fallback.
- `size` — `"xs"`, `"sm"`, `"md"` (default), `"lg"`, `"xl"`.
- `text` — a ready text instead of the initials: `"+3"`, `"?"`, `"AI"`. It wins over `icon`.
- `icon` — an icon from `march/icons` (or any node) drawn when there is no image and no `text`; for a guest or a bot.
- `color` — a fixed theme colour token instead of the colour taken from the name.
- `shape` — `"circle"` (default) or `"square"` (rounded corners, for teams, organisations, apps).
- `label` — the accessible name. Default: `name`, then `text`, then "Avatar" (translated).
- `decorative` — `true` hides the avatar from screen readers. Use it when the name is written right beside it, so the
  name is not read twice. Not reactive.
- `loading` — `"lazy"` (default) or `"eager"` for the `<img>`; use `"eager"` for an avatar at the top of the page.
- `class` — extra classes on the root.
- `children` — your own content instead of the image / letters (a logo SVG, an emoji).

## Example

```tsx
import { Avatar } from "march/ui";
import { user } from "march/icons";
import { For } from "march";

function CommentList(props: { comments: { id: string; author: string; photo?: string; body: string }[] }) {
  return <ul class="comments">
    <For each={props.comments} key="id">{(c) =>
      <li>
        {/* the name is written next to it, so the avatar itself is decorative */}
        <Avatar name={c().author} src={c().photo} size="sm" decorative />
        <b>{c().author}</b> {c().body}
      </li>}
    </For>
    {/* a guest has no name: show an icon and give it its own accessible name */}
    <li><Avatar icon={user} label="Guest" color="neutral" size="sm" /> Comments from guests are hidden.</li>
  </ul>;
}
```

## Accessibility and keyboard

The root has `role="img"` and an `aria-label` (the `label`, the name, the text or "Avatar"); the image (`alt=""`) and the
letters (`aria-hidden`) are hidden inside it, so a screen reader reads the name once. With `decorative` the whole avatar
is `aria-hidden` and has no role. An avatar is not focusable and has no keyboard behaviour; if clicking it should open a
profile, wrap it in a link or a Button that carries the name.

## Common mistakes

- Writing `alt` or `title` to name it: the name is `label` (or `name`); the inner `<img>` is always `alt=""`.
- Leaving out `decorative` when the name is printed beside the avatar: screen readers then say the name twice.
- Changing `src` to a new address after an earlier one failed: the avatar keeps the letters, because the failure is
  remembered. Re-create the avatar (for example inside a keyed `<For>` row) when the picture really changes.
- Passing a CSS colour (`"#f60"`) to `color`: it takes a theme colour token (`"brand-orange"`, `"neutral"`, …).
