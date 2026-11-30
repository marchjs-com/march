`UserMenu` is the "who am I" control of an app: a button showing the signed-in person's avatar, name and a second line
(usually the email), which opens a menu with the things they can do (profile, settings, switch account, sign out). It
usually sits at the bottom of a sidebar or at the right end of a top bar.

## When to use

- The account button of an app shell, with the menu of account actions: **UserMenu**.
- A menu that is not about the signed-in user (row actions, "more" menus): `Menu`.
- Only a picture of a person: `Avatar`.
- A sign-in or sign-up screen: `AuthLayout`.

## How it works

`UserMenu` runs once and builds a `Menu` whose trigger is a ghost button containing three parts: an `Avatar` (small), a
text block with the name and, when `detail` is given, a quieter second line, and a small up/down chevron. The name text
is an `OverflowText`, so a long name or email is clipped and scrolls on hover or focus instead of breaking the layout.

Everything that can change is live: `name`, `detail`, `avatar`, `items` and `class` accept plain values or
signals / functions, and only that text, image or list updates. With no avatar `src`, the avatar shows the initials of
`name` (and a colour derived from it). With no `name`, the button label falls back to "Account".

The menu is a normal `Menu`: `items` are `{ label, onSelect, icon, href, danger, disabled, hidden, can, shortcut }`
objects, `action()` objects (with their permission check, confirmation and toasts), links through `href`, and `"-"` for a
separator. Hidden or not-permitted items are left out. It opens above the button by default (`top-start`), which fits a
sidebar footer; use `bottom-end` for a top bar.

`compact` shows only the avatar. The text and the chevron carry the `m-rail-hide` class, so an icon rail that collapses
the sidebar also hides them.

## Props

- `name` — the person's name: the button text, the avatar's initials and the menu's label (default "Account"). Required.
- `detail` — a second line under the name, for example the email.
- `avatar` — the image URL of the avatar; without it the initials are drawn.
- `items` — the menu entries (see above); `"-"` is a separator. Required.
- `compact` — `true` shows only the avatar (a narrow rail or a top bar).
- `placement` — where the menu opens: `"top-start"` (default), `"top-end"`, `"bottom-start"` or `"bottom-end"`.
- `class` — extra classes on the button (it always has `m-user-btn`).

## Example

```tsx
import { UserMenu, action } from "march/ui";
import { user as session } from "./session";   // your own signed-in user store

const signOut = action("Sign out", async () => { await fetch("/api/logout", { method: "POST" }); location.assign("/login"); },
  { confirm: "Sign out of this device?" });

export function SidebarFooter() {
  return <UserMenu
    name={session().name}
    detail={session().email}
    avatar={session().photoUrl}
    placement="top-start"
    items={[
      { label: "Profile", href: "/account" },
      { label: "Switch account", onSelect: () => location.assign("/accounts") },
      "-",
      signOut,
    ]}
  />;
}
```

## Accessibility and keyboard

The trigger is a button that announces a menu (`aria-haspopup="menu"`, `aria-expanded`). Enter, Space or the Down arrow
opens the menu; Arrow keys move through the items, Enter selects, Escape closes and returns focus to the button. The
avatar is decorative, so the name text gives the button its accessible name; in `compact` mode the name is still the
button's label.

## Common mistakes

- Leaving out `name`: the button says "Account" and the avatar has no initials.
- Putting the menu where it opens off the screen: a footer needs `top-*`, a top bar needs `bottom-*`.
- Listing actions that are destructive without `confirm` on the `action()`: sign-out and delete deserve a confirmation.
- Using it for anything other than the signed-in user: use a plain `Menu`.
