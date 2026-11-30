`CornerMark` is the small round sign that sits in a corner of something bigger: the "video" icon on a photo tile so
people know it plays, the arrow that slides in on a project card when you hover it, the "+" badge on a story avatar.
It is a single `<span>`, absolutely positioned in the corner you name, with an icon (or your own content) centred in
it. Corner, size, look, colour and whether it is always visible or only on hover are props; the card or picture
under it stays clickable because the mark never takes pointer events.

## When to use

- A tiny, round, non-interactive hint in a corner of a picture, card or avatar: **CornerMark**.
- A number or status word ("3", "New", "Live"): **Badge**; an online / busy dot: **StatusDot**.
- A button in a corner (close, more): an **IconButton** positioned by your CSS, or **CornerControls**; CornerMark is
  never clickable.
- A whole decorative layer (gradient, glass, video) over a box: **Overlay**.

## How it works

`CornerMark` runs once and returns a `<span class="m-corner-mark …">`. Its parent decides where it sits, so the parent
must be a positioned element (`position: relative`). The easiest way is the class `m-corner-host` on the parent: the
stylesheet makes it `position: relative` with zero specificity, so your own `position` still wins.

- `corner`, `size`, `variant`, `ring`, `overlap`, `show` and `label` accept signals; only the matching class or
  attribute changes. `icon` and `children` are read once.
- Corners are logical: `top-end` is the top right in left-to-right text and the top left in right-to-left text.
- `show="hover"` hides the mark (faded and slightly lowered) until the nearest `.m-corner-host` ancestor is hovered or
  holds focus, then it slides in. On touch screens (no hover) it is always visible; under reduced motion it appears
  without sliding.
- `overlap` moves it about a fifth of its size outside the corner, as a badge on an avatar; `ring` draws a 2 px ring
  in the surface colour so it looks cut out of what it sits on.

## Props

- `icon` — an icon object from `march/icons`, an icon name, text or a node. Without it the children are used.
- `children` — content of the mark when there is no `icon` (a short text such as "4K").
- `corner` — `"top-start"`, `"top-end"` (default), `"bottom-start"` or `"bottom-end"`.
- `size` — `"sm"` (20 px), `"md"` (28 px, default) or `"lg"` (36 px); the inset from the corner grows with it.
- `variant` — `"scrim"` (default: dark translucent glass, readable on photos), `"surface"` (card colour with a
  shadow, for flat backgrounds) or `"solid"` (filled with the accent colour).
- `ring` — `true` adds a ring in the surface colour. Default `false`.
- `overlap` — `true` sits half outside the corner. Default `false`.
- `show` — `"always"` (default) or `"hover"` (see above).
- `label` — accessible name. With it the mark is `role="img"`; without it the mark is hidden from screen readers.
- `class` — extra classes. The colour comes from the common prop `m:color` (`m:color="brand-orange"`); on `scrim` it
  tints the icon, on `surface` it colours the icon, on `solid` it is the fill.

## Example

```tsx
import { CornerMark, Picture, Avatar } from "march/ui";
import { video, arrowUpRight, plus } from "march/icons";

function ClipTile(props: { href: string; thumb: string; title: string }) {
  // the link names the media kind itself, so the mark stays decorative
  return <a class="tile m-corner-host" href={props.href} aria-label={`Video: ${props.title}`}>
    <Picture src={props.thumb} alt="" fit="cover" />
    <CornerMark icon={video} />
  </a>;
}

const ProjectCard = (props: { href: string; name: string }) =>
  <a class="card m-corner-host" href={props.href}>
    {props.name}
    {/* slides in on hover or keyboard focus */}
    <CornerMark icon={arrowUpRight} variant="surface" show="hover" />
  </a>;

const AddStory = () => <span class="m-corner-host">
  <Avatar name="Ada Lovelace" />
  <CornerMark corner="bottom-end" icon={plus} variant="solid" m:color="brand-orange" size="sm" ring overlap />
</span>;
```

## Accessibility and keyboard

Without `label` the mark is `aria-hidden="true"`: say what it means in the name of the tile or link ("Video: …").
With `label` it is `role="img"` with that name. It is never focusable and never receives clicks. `show="hover"`
also appears on keyboard focus inside the host, so keyboard users see the same hint.

## Common mistakes

- Forgetting the positioned parent: the mark then lands in the corner of some distant ancestor. Add `m-corner-host`.
- Writing `color="…"` on it: there is no `color` prop; use `m:color`.
- Wrapping it in a button to make it clickable: it has `pointer-events: none`. Use an IconButton for actions.
- Using `show="hover"` for information people need on touch devices: there it is always shown, but on desktop it is
  invisible until hover, so do not hide essential facts in it.
