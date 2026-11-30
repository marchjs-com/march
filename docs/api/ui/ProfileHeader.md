`ProfileHeader` is the top block of a social profile page: a cover image (or a soft gradient in the four brand colours),
the avatar in a story ring that overlaps the cover, the name with an optional verified mark, the handle and the bio, a
row of stats (posts, followers, following) with rolling numbers, and the action buttons: Follow, Message and a ⋯ menu,
or "Edit profile" on your own profile. Like `PostCard`, it only draws; you hold the data and react to the callbacks.

## When to use

- The top of a profile or channel page: **ProfileHeader**.
- One post in a feed: **PostCard**. A plain person row in a list: **ListRow** with an **Avatar**.
- Only a follow button somewhere else (a suggestions list): **FollowButton** on its own.
- A settings page for the account: a form, not this.

## How it works

`user` is one object, or an accessor: `{ name, handle?, avatar?, cover?, bio?, verified?, story?, posts?, followers?,
following?, private? }`. Everything redraws only where it changed.

- **Who sees which buttons.** `self` switches the whole role. For somebody else's profile (`self` false), the Follow
  button shows if you pass `onFollow`, and the Message button if you pass `onMessage`; without the callback the button
  is simply not there. With `self`, only an "Edit profile" button shows, and only if `onEdit` is given. The ⋯ menu
  (`menu`) shows in both cases when it has items.
- **Follow state.** `follow` is `"follow"` (default), `"following"` or `"requested"` (a `FollowState`);
  `onFollow(next)` is called with the state the button wants to move to, and you set your signal. While it is
  `"following"` the header shows one more follower than `user.followers`, so the number rolls together with the button.
  For a `user.private` account the button moves to `"requested"` instead of `"following"`.
- **Stats.** `stats` is `true` (all three), `false`, or an ordered list such as `["followers", "following"]`. Each
  stat is a tile with a rolling number; give `onStat(which)` to make them buttons that open the matching list.
- **Avatar and story.** `user.story` sets the ring (`"none"` by default, `"new"`, `"seen"` or `"close"`). With `onAvatar` the
  avatar becomes a button; use it to open a StoryViewer.
- **Cover.** `cover` is `"sm"` (120 px), `"md"` (default, 168), `"lg"` (216) or `"none"` (no cover at all).
  Without `user.cover` the cover shows the brand-colour gradient.

## Props

- `user` — the profile. Required.
- `self`, `follow`, `onFollow`, `onMessage`, `onEdit`, `onStat`, `onAvatar` — role, state and callbacks, above.
- `menu` — ⋯ menu items; `menuIcon` — its icon.
- `cover`, `stats` — cover size and the stats row.
- `labels` — own texts: `profile(name)`, `edit`, `message`, `more`, `verified`, `posts`, `followers`, `following`.
- `verifiedIcon`, `messageIcon` — own icons; `false` hides the verified mark or the Message icon. `messageColor` — a
  colour token that turns the Message button into a filled `primary` button of that colour (default: neutral).
- `class` — on the `<section>`.

## Example

```tsx
import { ProfileHeader, type ProfileUser } from "march/ui";
import type { FollowState } from "march/ui";

function ProfilePage(props: { user: ProfileUser; mine: boolean }) {
  let $follow: FollowState = "follow";
  return <ProfileHeader
    user={props.user}
    self={props.mine}
    follow={$follow}
    // set the state the button asks for; the follower count rolls up by itself
    onFollow={(next) => { $follow = next; void api.setFollow(props.user.handle, next); }}
    onMessage={() => openChat(props.user.handle)}
    onEdit={() => openEditor()}
    onStat={(which) => openList(which)}
    stats={["posts", "followers", "following"]}
    menu={[{ label: "Block", danger: true, onSelect: () => block(props.user.handle) }]}
  />;
}
```

## Accessibility and keyboard

The block is a `<section>` named "Profile of <name>" (`labels.profile`); the name is a level-2 heading. The cover is
decorative (hidden from assistive technology). Follow, Message, Edit, the menu button, the stat tiles (when `onStat`
is given) and the avatar (when `onAvatar` is given) are real buttons reached with Tab and activated with Enter or
Space.

## Common mistakes

- Expecting a Follow button without `onFollow`: no callback, no button. The same holds for `onMessage` and `onEdit`.
- Adding 1 to `user.followers` yourself when the state turns `"following"`: the header already does, so the number would
  be wrong by one.
- Expecting `labels` to rename the Follow button: its text comes from `FollowButton`.
- Setting `cover="none"` and still passing `user.cover`: the image is not drawn.
- Moving a follow state yourself for a private account: pass `user.private` and let the button ask for `"requested"`.
