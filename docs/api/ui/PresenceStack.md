`PresenceStack` shows who is here right now: a row of overlapping avatars, each in the person's own colour with a ring
and a dot for online, idle, away or offline, a little typing bubble, and a "viewing" or "editing" tag. "+N" opens the
full list grouped by state with a Follow button. People pop in when they join and shrink out when they leave.

## When to use

- The heads at the top of a shared document, board or call: who else is looking at this.
- Following someone's view in a collaborative editor (`onFollow`).
- A static group of people (members of a team): use **AvatarGroup**; PresenceStack is about live state.

## How it works

The people come from `peers` (`{ id, name, src?, state?, typing?, activity?, color? }[]`, read live) or from a
PresenceManager passed as `presence` (its peers' `meta` carries name, src, typing, activity, color;
`peersFromPresence()` does that mapping). Present people come first unless `sort={false}`. The first `max` (4) are shown,
the rest are behind "+N".

Avatars are keyed by id: a state change updates the same avatar and cross-fades its ring; a join pops and slides in; a
leave shrinks out and is removed when the animation ends. The colour is a stable hash of the id into the peer palette, the
same one LiveCursors and Comment use.

## Props

- `peers` or `presence`; `max`, `size`, `layout` (`"stack"` or `"row"` with names), `sort`.
- `palette`, `colorOf`; parts `ring`, `dot`, `typing`, `tag`, `more`, `row` (each true, false or your own drawing).
- `following`, `onFollow`, `onPeerClick`, `onOpenChange`, `announce`, `labels`.
- `motion`, `enter`, `leave`, `change`, `appear` — each animation off, a preset, timing or your own function.

## Example

```tsx
import { PresenceStack } from "march/ui";
import { presence } from "march/managers/presence";

function DocHeader() {
  let $follow: string | null = null;
  return <PresenceStack presence={presence()} max={5} following={$follow}
    onFollow={(p) => { $follow = p?.id ?? null; }} announce />;
}
```

## Common mistakes

- New `id`s for the same person on every update: the avatar leaves and joins again. Keep ids stable.
- Expecting Follow to move the view: `onFollow` tells you who to follow; scrolling or moving your viewport is yours.
