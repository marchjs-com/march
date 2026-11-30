`BottomNav` is the tab bar at the bottom of a phone-sized app: three to five destinations ("Home", "Search",
"Inbox", "Profile") that are always one thumb away. You give it the list of tabs and the id of the active one; it draws
the bar, slides a coloured bubble to the active tab, pops its icon, shows count or dot badges, and, if you ask, adds a
raised round **Create** button in the middle that can open a small menu of actions (new post, story, live…).

## When to use

- The main navigation of a mobile or narrow layout, where the person switches between a few top-level areas: **BottomNav**.
- Navigation that holds many items, nested sections or a wide screen: a sidebar or a top **Tabs** bar scales better.
- Switching panels inside one page (Details / Activity / Files): **Tabs**, not BottomNav.
- A single primary action floating over the content: a **Button** with `shape="pill"`; use BottomNav's Create slot only
  when that action belongs to the bar itself.

## How it works

`BottomNav` runs once and returns a `<nav>`. The tab list (`items`) is read once, so build it before you render; the
things that change (`value`, labels, badges, `variant`, `tint`, `labels`, `bubble`, `motion`) accept a plain value **or**
an accessor / signal and update in place.

- The bar is one row of equal slots. Each item is a `<button>`, or an `<a href>` when it has `href`. A click on a tab
  that is not active calls `onChange(id)`; clicking the active tab does nothing. With an `href` and an `onChange`, a
  plain click is handled by you (`preventDefault`), while Ctrl / Cmd / Shift clicks keep the browser's "open in new tab".
- `value` marks the active tab: `aria-current="page"`, the `is-active` class, and the bubble. If no item matches
  `value` (or it is `null`), nothing is active and the bubble hides.
- The bubble is a single element behind the tabs. When `value` changes it is moved to the new slot and the motion engine
  plays the difference (a FLIP slide with a slight overshoot); the new icon pops. `motion={false}` skips all of it.
- With `tint="brand"` (default) each tab has its own colour: `item.color`, or the four HADİ colours in turn.
  `tint="accent"` uses the theme accent for every tab.
- The middle button: give `onCreate` and/or `createActions`. It sits at index `floor(items.length / 2)`, so with four
  tabs it is exactly in the middle. Around it runs a ring: a conic gradient of the `ring` colours (default
  `HADI_RING`) that turns once per 12 seconds. The ring is decorative and stays still with reduced motion or
  `motion={false}`.
- With `createActions`, pressing Create opens a menu (`createMenu`: `"fan"` round buttons on an arc, `"stack"` pills
  above the button, `"sheet"` a list rising from the bottom). Picking an action runs its `run()` first and then
  `onAction(id)`. If you also gave `onCreate`, a long press (about half a second) runs `onCreate` directly: the
  "default action" gesture. Without actions, a press spins the button and calls `onCreate`.

## Props

- `items` — the tabs. Each: `id` (required, unique), `label` (text or accessor), `icon`, `activeIcon` (icon while
  active; default `icon`), `badge` (a count: hidden at 0, 100 and more shown as "99+"), `dot` (a red dot instead of a
  count), `color` (a colour token for the bubble), `href` (render a link).
- `value` — the id of the active tab; required, may be a signal.
- `onChange` — called with the picked tab's id.
- `onCreate` — shows the Create button; the handler for a press (or a long press when `createActions` is set).
- `createActions` — the menu's actions: `{ id, label, icon?, desc?, color?, badge?, disabled?, hidden?, run? }`. May be
  an accessor, so the list stays live.
- `createMenu` — `"fan"` (default), `"stack"` or `"sheet"`.
- `createTitle` — the menu's name and the sheet heading; `false` removes the visible heading.
- `createHandle` — the grab handle of the sheet look; default `true`.
- `onAction` — called with the picked action's id after its own `run`.
- `createLabel` / `createIcon` — accessible name (default "Create", translated) and icon (default a plus).
- `ring` — colours of the ring: colour tokens (`"brand-orange"`, `"primary"`) or any CSS colour; `false` hides the
  ring. Read once.
- `bubble` — `false` removes the bubble; the active tab is then shown by colour only.
- `motion` — `false` makes everything change at once.
- `labels` — `false` hides the text under the icons (the label stays the accessible name).
- `variant` — `"floating"` (default: rounded bar with space around it) or `"flat"` (edge to edge).
- `tint` — `"brand"` (default) or `"accent"`.
- `label` — name of the navigation landmark (default "Main", translated).
- `class` — extra classes on the `<nav>`.

## Example

```tsx
import { BottomNav } from "march/ui";
import { home, search, bell, user } from "march/icons";

export function AppShell() {
  let $tab = "home";
  let $unread = 3;

  const tabs = [
    { id: "home", label: "Home", icon: home },
    { id: "search", label: "Search", icon: search },
    { id: "inbox", label: "Inbox", icon: bell, badge: () => $unread },
    { id: "me", label: "Profile", icon: user, dot: () => true },
  ];

  // The Create menu: shown as a fan of round buttons around the middle button
  const actions = [
    { id: "post", label: "New post", run: () => openComposer("post") },
    { id: "story", label: "Story", run: () => openComposer("story") },
  ];

  return (
    <BottomNav
      items={tabs}
      value={$tab}
      onChange={(id) => ($tab = id)}
      createActions={actions}
      onCreate={() => openComposer("post")} // long press runs this directly
    />
  );
}
```

## Accessibility and keyboard

The bar is a `<nav>` landmark named by `label`. Tabs are real buttons or links, reachable with Tab and activated with
Enter / Space; the active one has `aria-current="page"`. Each tab's `aria-label` is its `label`, so hiding the visible
text keeps it readable to screen readers. The Create button has `aria-haspopup="menu"` and `aria-expanded` while it
has actions.

## Common mistakes

- Writing `onChange={(id) => $tab = id}` but passing `value="home"` as a constant: the bubble never moves. Pass the signal.
- Adding items later by pushing into the array: `items` is read once. Make a new BottomNav, or use badges and `hidden`
  actions for live changes.
- Expecting a long press without `onCreate`: it needs both `createActions` and `onCreate`.
- Using more than five tabs: the slots get too narrow, and very narrow bars hide the labels.
