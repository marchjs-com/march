`shortcutsFeature` is the built-in layout feature behind `features={{ shortcuts: true }}`. It makes an app's keyboard
shortcuts discoverable: pressing `?` opens a dialog that lists every described shortcut, grouped, and holding `Alt`
shows a small key badge on each element of the page that has a shortcut. It is off by default.

## When to use

- Apps with keyboard shortcuts (editors, admin tools, mail-like lists) whose users should be able to find them.
- Not needed when the app has no shortcuts: the dialog would be empty.

## How it works

When it starts, the feature loads the shortcut-hint interface in its own chunk and mounts it once at the end of the
page. That interface draws what the shortcut-hint manager reports:

- Holding the hold key (default `Alt`) for 450 ms shows a badge next to every element with `aria-keyshortcuts` or
  `data-hotkey` (buttons with a `command:` set `aria-keyshortcuts` themselves). Pressing another key with it (a real
  chord like `Alt+S`) hides them, because the user is using a shortcut, not looking.
- Pressing `?` opens a "Keyboard shortcuts" dialog listing every shortcut that has a description (hotkey-manager
  bindings and shortcuts declared with March's key helpers), grouped, each with its keys; shortcuts not available on
  the current screen (another scope, under a modal) are dimmed.

The keys themselves (`Alt`, `?`) and which elements count are settings of the shortcut-hint manager, not options of
this feature. Stopping the feature removes the badges, the dialog watcher and its listeners. The feature has no
options.

## Example

```tsx
import { Layout, Button } from "march/ui";
import { Outlet } from "march/router";

// "?" lists the shortcuts; holding Alt shows the "N" badge on the button.
export const App = () =>
  <Layout features={{ shortcuts: true }}>
    <Button aria-keyshortcuts="N" on:click={() => newDraft()}>New draft</Button>
    <Outlet />
  </Layout>;

declare function newDraft(): void;
```

## Common mistakes

- Writing `aria-keyshortcuts` on an element without binding the key: the badge appears but the key does nothing.
  Bind it with the hotkey manager or a `command:`.
- Mounting `ShortcutHints` yourself as well as turning on this feature: two sets of badges. Use one of them.
