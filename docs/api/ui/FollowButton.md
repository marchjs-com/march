`FollowButton` is the "Follow" button of a profile, a channel or a page. It knows the three states of a follow: not
following yet ("Follow", a filled pill with a +), following ("Following", an outlined pill with a tick) and, for a
private account, a request waiting for approval ("Requested", with a clock). Pressing it tells you the next state; you
store it (and call your server), and the button animates between the two looks: the pill's width springs from one
label to the other, the icon turns in, and a small burst of coloured dots celebrates a new follow. Hovering "Following"
turns it red, a warning that pressing it will unfollow.

## When to use

- Following / unfollowing a person, a team, a channel, a tag: **FollowButton**.
- Any other on/off action with a pressed look (Subscribe to a thread, Mute): a **Button** with `pressed`.
- Liking a post: **LikeButton**.
- Joining a group where joining has its own form or rules: an **ActionButton** with an `action()` (confirmation,
  permission check), since follow has no confirmation step.

## How it works

`FollowButton` runs once and returns a pill-shaped **Button** (`class="m-follow"`). It is controlled: the button shows
whatever `state` says, and a press only calls `onChange(next)`.

- Next state: from `"follow"` it is `"following"`, or `"requested"` when `private` is true; from `"following"` or
  `"requested"` it is `"follow"` (unfollow, or cancel the request).
- Look: `"follow"` is the filled primary variant (brand blue, or the colour of `m:color`); `"following"` and
  `"requested"` are the outlined secondary variant with `aria-pressed="true"`.
- Motion, right after `onChange` returns (a microtask later): if the width changed, it springs from the old width to the
  new one in 380 ms (not with `block`); the icon turns in. When the new state is `"following"`, eight dots burst out of
  the button (not for a request). All of this runs on the motion engine and is skipped with reduced motion; only the
  state change remains.
- Sizes: `md` is 42 px high, `sm` 32 px.

## Props

- `state` (required) — `"follow"` (also when `undefined`), `"following"` or `"requested"`. Plain value or accessor /
  signal; it must change for the button to change.
- `onChange` (required) — `(next) => void`, called on press with the next state. Update `state` here.
- `private` — `true`: following sends a request (`"requested"`) instead of following at once.
- `name` — whom it follows, used in the accessible name ("Follow Deniz").
- `size` — `"sm"` or `"md"` (default).
- `block` — `true` stretches it to the container width (no width spring then).
- `labels` — your own button texts, any subset of `{ follow, following, requested }` ("Join" / "Member" / "Waiting").
- `ariaLabel` — `(state, name) => string`, your own accessible name.
- `icon` — `true` (default: +, tick, clock), `false` for none, or `(state) => node` for your own.
- `burst` — `false` turns off the dots on a new follow.
- `morph` — `false` turns off the width spring and the icon turn.
- `class` — extra classes on the button.

## Example

```tsx
import { FollowButton } from "march/ui";
import type { FollowState } from "march/ui";

function ProfileActions(props: { user: { id: string; name: string; private: boolean; follow: FollowState };
  save: (id: string, s: FollowState) => Promise<void> }) {
  let $state = props.user.follow;
  const change = async (next: FollowState) => {
    const before = $state;
    $state = next;                       // update at once: the morph measures the new label right away
    try { await props.save(props.user.id, next); }
    catch { $state = before; }           // the server said no: go back
  };
  return <FollowButton state={$state} onChange={change} name={props.user.name} private={props.user.private} />;
}
```

## Accessibility and keyboard

It is a native button with `aria-pressed` (pressed while following or requested), so Tab reaches it and Enter / Space
press it. With `name` its accessible name says what pressing does: "Follow Deniz", "Following Deniz, press to
unfollow", "Follow request sent to Deniz, press to cancel" (translated). Without `name` the name is the visible label.
The icon and the burst are decorative (`aria-hidden`).

## Common mistakes

- Passing a plain `state="follow"` and no update in `onChange`: the button never changes. Keep the state in a signal
  and set it in `onChange`.
- Setting the state only after the server answers (`await save(); $state = next`): the button looks unresponsive and
  the width spring is skipped, because the label has not changed when it measures. Update first, roll back on error.
- Expecting a confirmation before unfollowing: there is none; the red hover is the only warning. Ask with `confirm()`
  in `onChange` if your app needs it.
- Giving `labels` but no `name`: screen readers then hear only "Following", without whom.
