`ActivityBar` is the narrow strip of icons at the edge of a code editor or a tool app that decides which side view is
open: Files, Search, Source control, Extensions. You give it the list of views and the id of the open one; it draws
one icon button per view, a line that glides to the active icon, optional count badges, and items pinned to the far
end (settings, account). Pressing the icon of the view that is already open closes the side view, so the same bar
both switches and collapses the panel next to it.

## When to use

- An editor-like layout where one side panel shows one of several views: **ActivityBar**.
- A row of tabs above content with its own panel per tab: **Tabs** (or **TabList** for the strip alone).
- The main navigation of an app, with pages, groups and a filter: **NavMenu** or **NavSidebar**.
- A row of toolbar buttons that each run a command, with no "current" state: **ButtonGroup** / **IconButton**.

## How it works

ActivityBar runs once and is built on **TabList**: the bar is a `role="tablist"`, each view is a `role="tab"`
button, and focus roves inside it with only one Tab stop. It does not own the open view: it reads `value` and calls
`onChange(id)` when you pick a view, or `onChange(null)` when you pick the open one again (unless `collapsible` is
`false`). You store that in a signal and render the side panel from it.

- `items` can be an array or an accessor; adding or removing views re-renders the bar. Items with
  `position: "end"` are moved after the others and pushed to the far end of the bar.
- An item with `onSelect` is an action, not a view: pressing it runs `onSelect()`, never calls `onChange` and is
  never marked as selected (a Settings or Account button).
- `badge` (a number or an accessor) shows a small primary `Badge`; `0`, `null` and `undefined` hide it.
- `shortcut` (for example `"mod+shift+e"`) is added to the tooltip and the accessible name and written to
  `aria-keyshortcuts`. The bar does not register the key itself; bind it with your own shortcut code.
- The indicator is a `<span>` moved by the motion engine's sliding indicator after each change of `value`, `items`
  or `orientation`. `motion="fade"` makes it appear at the new place; `"none"` places it without animation.
- `orientation` is live: switching between `"vertical"` and `"horizontal"` turns the same element, moves the
  indicator to the other edge and changes which arrow keys move focus.
- `subItems`: when the selected item has `children`, they are drawn as smaller buttons right under it (a group
  named after the parent). `subValue` marks the current child with `aria-current="page"`; pressing one calls
  `onSubSelect(child, parent)`, or `onChange(child.id)` when you did not give `onSubSelect`.

## Props

- `items` — the views: `{ id, label, short?, icon, badge?, position?, shortcut?, onSelect?, children? }`. `label`
  is the accessible name and tooltip; `short` is a shorter text shown under the icon with `showLabels`. Required.
- `value` — id of the open view, or `null` when the side view is collapsed. Accepts a signal. Required.
- `onChange` — `(id: string | null) => void`, called when a view is chosen or collapsed. Required.
- `collapsible` — `true` (default): choosing the open view again sends `null`. `false`: it sends the same id again.
- `orientation` — `"vertical"` (default) or `"horizontal"` (a bottom bar on phones). Accepts a signal.
- `controls` — the DOM id of the side panel; written to every tab's `aria-controls`.
- `label` — accessible name of the bar. Default `"Views"` (translated).
- `indicator` — `false` removes the gliding line. Default `true`.
- `motion` — `"glide"` (default), `"fade"` or `"none"`: how the indicator reaches a new view.
- `tooltips` — `false` drops the name tooltips; the accessible name stays. Default `true`.
- `showLabels` — `true` writes the name (`short`, else `label`) under each icon, making a wider rail.
- `glass` — `true` (or a signal): frosted, see-through bar tuned by `--m-glass-tint` and `--m-glass-blur`.
- `subItems`, `subValue`, `onSubSelect` — the children of the selected item, described above.
- `class` — extra class on the bar. The colour comes from `m:color` like on every component.

## Events

Only callbacks: `onChange(id | null)`, `onSelect()` per item, `onSubSelect(child, parent)`.

## Example

```tsx
import { ActivityBar } from "march/ui";
import { files, search, gitBranch, settings } from "march/icons";

function EditorShell(props: { openSettings: () => void; changes: () => number }) {
  let $view: string | null = "files";
  return <div class="shell">
    <ActivityBar
      value={$view}
      onChange={(id) => { $view = id; }}   // null when the open view is pressed again
      controls="side-view"
      items={[
        { id: "files", label: "Files", icon: files, shortcut: "mod+shift+e" },
        { id: "search", label: "Search", icon: search },
        // the badge follows the accessor; 0 hides it
        { id: "git", label: "Source control", icon: gitBranch, badge: props.changes },
        // an action at the far end: never becomes the selected view
        { id: "settings", label: "Settings", icon: settings, position: "end", onSelect: props.openSettings },
      ]}
    />
    {/* the side panel exists only while a view is open */}
    <If when={$view}>
      <aside id="side-view">{$view === "files" ? <FileTree /> : <SearchPanel />}</aside>
    </If>
  </div>;
}
```

## Accessibility and keyboard

The bar is a `tablist` named by `label`, with `aria-orientation`. Only the selected view (or the first one when none
is open) is in the Tab order. ↑ / ↓ move focus in a vertical bar, ← / → in a horizontal one (mirrored in
right-to-left text), Home and End jump to the ends, and focus wraps around. Activation is manual: arrows only move
focus, Enter or Space opens the view. Every tab has an `aria-label` that includes its shortcut, and the badge is read
with it.

## Common mistakes

- Writing `onChange={(id) => $view = id!}`: the `null` that means "collapsed" becomes a broken id. Keep the signal
  `string | null` and render nothing for `null`.
- Expecting `shortcut` to bind the key: it only documents it. Register the shortcut yourself.
- Giving an action item both `onSelect` and the hope of being selected: an item with `onSelect` never becomes `value`.
- Passing `color="…"`: there is no such prop; use the common prop `m:color`.
