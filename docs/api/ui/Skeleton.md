`Skeleton` draws grey placeholder shapes in the place where content is about to appear: a few text lines, a block of a
set height (an image, a chart) or a circle (an avatar). A soft light moves across them while the data loads. Because
the shapes have roughly the size of what will replace them, the page keeps its layout when the data arrives: nothing
jumps, and the wait feels shorter than a spinner in an empty box.

## When to use

- You know the layout of the content that is loading (a profile card, a list of rows, an article): **Skeleton**.
- The layout is unknown or the whole area is loading: **Loader**.
- A small busy mark in a button or a line of text: **Spinner** (or Button's `loading`).
- Work with a measurable amount (an upload): **Progress**.
- The data has loaded and there is nothing: **Empty**, not a skeleton that never resolves.

## How it works

`Skeleton` runs once and returns one element. Which one depends on the props, checked in this order:

1. `shape="circle"`: a single round `<div class="m-skel m-skel-circle">`, 2.5rem by default (`height` picks 2rem,
   2.5rem or 3.5rem; the CSS variable `--m-skel-size` sets any other size). It is `aria-hidden`.
2. `block`: a single rectangle, `<div class="m-skel m-skel-block">`, 3rem / 7rem / 14rem high for `sm` / `md` / `lg`,
   full width. It is `aria-hidden`.
3. Otherwise: a column of `lines` thin bars (default 3) in `<div class="m-skel-lines" role="status" aria-busy="true">`,
   named by `label` ("Loading" by default). The last bar is 60% wide so it looks like the end of a paragraph.

The structure is fixed when it is created: changing `lines` or `block` later has no effect, only `class` and `label`
follow a getter. The shimmer is a CSS animation; it stops with `shimmer={false}` and with reduced motion. Skeleton
holds no state or timers; replace it with the real content (for example in the other branch of an `<If>`) and it is
gone.

## Props

- `lines` — the number of text bars. Default `3`.
- `shortLast` — `true` (default) makes the last of several bars shorter; `false` keeps every bar full width.
- `block` — `true` draws one rectangle instead of lines. Default `false`.
- `height` — `"sm"`, `"md"` (default) or `"lg"`: the block's height, or the circle's size.
- `shape` — `"circle"` draws one round shape (an avatar placeholder).
- `colors` — `"brand"`: a shimmer tinted with the four category colours; `"single"`: a neutral grey shimmer even in a
  multicolour theme. Unset: the theme's choice.
- `shimmer` — `true` (default) the moving light; `false` still shapes.
- `label` — the accessible name of the lines. Default "Loading" (translated). Blocks and circles have no name.
- `class` — extra classes on the element (for your own width, margin or border radius).

## Example

```tsx
import { Skeleton, Avatar } from "march/ui";
import { query } from "march/data";

type User = { name: string; bio: string; avatar: string };

function ProfileCard(props: { api: { me(o: { signal: AbortSignal }): Promise<User> } }) {
  const me = query(({ signal }) => props.api.me({ signal }));
  return <article class="profile">
    {/* the function child receives the loaded user */}
    <If when={me()}>{(u: User) =>
      <div class="profile-row">
        <Avatar src={u.avatar} name={u.name} size="lg" decorative />
        <div><h3>{u.name}</h3><p>{u.bio}</p></div>
      </div>}
      <Else>
        {/* the same layout: a 3.5rem circle where the avatar goes, two lines where the text goes */}
        <div class="profile-row">
          <Skeleton shape="circle" height="lg" />
          <Skeleton lines={2} label="Loading the profile" />
        </div>
      </Else>
    </If>
  </article>;
}
```

## Accessibility and keyboard

Text lines are a `role="status"` region with `aria-busy="true"` and the label "Loading" (or yours), so a screen reader
knows that this part is still on its way. Blocks and circles are `aria-hidden`: they are decoration, and one status per
region is enough, so put them next to lines or inside a region that says it is loading. Nothing is focusable. The
shimmer stops for people who prefer reduced motion.

## Common mistakes

- Rendering many line skeletons on one page: each one is a status region with the same name. Use one lines skeleton
  per region and blocks / circles for the rest.
- Skeleton shapes that do not match the content (three lines for a one-line title): the page still jumps. Match the
  number of lines and the block height.
- Changing `lines` with a signal: the bars are created once. Render a new Skeleton.
- Leaving the skeleton up when loading failed: show an **ErrorBox** instead, or people wait forever.
