`registerCommands(list)` adds commands to the command palette (the Ctrl+K "go anywhere, do anything" box). Each command
is a titled thing the person can find by typing and run with Enter: "New project", "Switch to dark theme", "Delete
selected". Components can register their commands while they are on screen and the palette lists whatever is registered
at that moment.

## When to use

- Making a feature reachable from the palette: register its commands where the feature lives.
- Commands that exist only while a page or component is shown: call it inside that component; it is removed with it.
- Searchable **pages** (navigation): `registerPages(list)`, the sibling function; `NavMenu` does it for its items.
- A command you also show in buttons and menus, with confirmation and permission checks: define an `action()` once and
  put the action object in the list; the palette runs it like every other place does.
- Showing the palette itself: the **CommandPalette** component.

## How it works

A shared list of lists lives at module level. `registerCommands` adds your list to it and returns a function that
removes it again. If it is called inside a component, the list is removed automatically when that component is
disposed; outside, call the returned function yourself. `list` may be an array or an **accessor** (a function that
returns the array); an accessor is read reactively, so commands can appear, disappear or change title while the page
lives.

Each entry is either an `action()` object or a plain object:

- `id` and `title` (a string, or a function for a translated, live title);
- `run` — what happens when it is chosen; or `href` to navigate;
- `group` — a heading in the results; `keywords` — extra words to match (searched with typo tolerance, see `rank`);
- `icon`, `shortcut` (a combination such as `"mod+shift+t"`, shown as a label);
- `hidden` — a boolean or function; a hidden command is not offered;
- `can` — a permission check (see `can`); commands the person may not use are left out.

## Parameters

- `list` — an array of commands, or a function returning one (or `null` / `undefined`).

## Returns

A function `() => void` that unregisters the list.

## Example

```tsx
import { registerCommands, setTheme, action } from "march/ui";

const clear = action("Clear completed", () => api.clearDone(), { confirm: "Remove all completed tasks?" });

function TasksPage() {
  let $selected: string | null = null;
  // removed automatically when the page is left
  registerCommands(() => [
    { id: "theme-dark", title: "Switch to dark theme", group: "Appearance", keywords: "night mode", run: () => setTheme("dark") },
    { id: "task-open", title: "Open selected task", group: "Tasks", hidden: $selected == null, run: () => open($selected!) },
    clear, // an action brings its own label, confirmation and permission
  ]);
  return <div>…</div>;
}
```

## Common mistakes

- Registering inside an event handler: there is no owner, so the commands stay forever. Keep the returned function and
  call it, or register in the component body.
- Giving the same `id` to two commands: the palette cannot tell them apart; keep ids unique.
- Passing a plain array that you later mutate: pass a function so the palette reads the current list.
