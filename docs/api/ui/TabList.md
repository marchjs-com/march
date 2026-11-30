`TabList` is the tab strip on its own: a row (or column) of tab buttons with the right roles, roving keyboard focus and
a selected tab, but no panel. Use it when the tabs decide something that is not a panel right under them: which route
an outlet shows, which series a chart draws, which side view an editor opens. **Tabs** is `TabList` plus a panel, and
**ActivityBar** is built on it too, so all three behave the same from the keyboard.

## When to use

- A strip that drives content you render yourself, elsewhere: **TabList**.
- Tabs with their panels managed for you (one panel alive at a time, URL sync, motion): **Tabs**.
- An editor's icon bar with collapse, badges and a gliding indicator: **ActivityBar**.
- A site's main navigation between unrelated pages: router **Link**s in a `<nav>` or **NavMenu**.

## How it works

TabList runs once and renders a `<div role="tablist">` with one `<button role="tab">` per entry. It owns no state:
it shows `value` as selected and calls `onSelect(id)` when a tab is clicked or chosen from the keyboard. You keep the
id in a signal.

- `tabs` may be an array or an accessor; entries with `hidden` true are left out, and the list re-renders when it
  changes. Labels, badges, `disabled`, `title`, `dirty` and `closable` may be accessors and update in place.
- If no tab matches `value`, the first enabled tab is the Tab stop, so the strip stays reachable.
- `orientation` (`"horizontal"` by default) sets which arrow keys move and writes `aria-orientation` when given.
- `activation="auto"` (default) calls `onSelect` as the arrows move; `"manual"` only moves focus.
- `tabId(id)` sets each button's DOM id (default: generated); `controls` writes `aria-controls` on every tab, so your
  panel can use `aria-labelledby` with the active tab's id.
- `wrap(button, tab)` lets you wrap each button (ActivityBar puts a `Tooltip` around it); `tabProps(tab)` adds
  attributes and events to each button (a drag handle's `onPointerdown`, `onContextmenu`, `data-*`, classes).
- `variant="none"` drops the built-in look (no `m-tabs-bar` / `m-tab` classes) so you can style it fully.
- `children` are placed inside the strip before the tabs (ActivityBar's sliding indicator).

## Props

- `tabs` — `{ id, label, icon?, badge?, dirty?, closable?, title?, disabled?, hidden? }[]` or an accessor. Required.
- `value` — the selected id (value or accessor). Required.
- `onSelect` — `(id) => void`, a tab was chosen. Required.
- `orientation` — `"horizontal"` (default) or `"vertical"`; accepts a signal.
- `activation` — `"auto"` (default) or `"manual"`.
- `label` — accessible name of the tablist.
- `variant` — `"line"` (default), `"pill"`, or `"none"` (no look).
- `controls` — id of the element the tabs control.
- `tabId` — `(id) => string`, the DOM id of a tab button.
- `wrap` — `(button, tab) => node`, wraps each tab button.
- `tabProps` — `(tab) => attributes`, extra attributes and events per tab.
- `onClose`, `closeIcon`, `labels` — as in Tabs: the × of closable tabs and Delete call `onClose(id)`.
- `children` — content inside the strip, before the tabs.
- `class` — extra class on the strip.

## Example

```tsx
import { TabList } from "march/ui";
import { navigate, path } from "march/router";

// the tabs choose a route; the page below is the router's Outlet
function ReportTabs() {
  const current = () => path().split("/")[2] ?? "overview";
  return <TabList
    label="Report sections"
    value={current}
    onSelect={(id) => navigate(`/reports/${id}`)}
    activation="manual"   // arrows only move focus: no navigation per key press
    tabs={[
      { id: "overview", label: "Overview" },
      { id: "revenue", label: "Revenue" },
      { id: "churn", label: "Churn", title: "Updated nightly" },
    ]}
  />;
}
```

## Accessibility and keyboard

`role="tablist"` (named by `label`) with `role="tab"` buttons carrying `aria-selected` and, when given,
`aria-controls`. One Tab stop: the selected tab. ← / → (↑ / ↓ when vertical; mirrored in right-to-left text) move
focus, Home / End jump to the ends, focus wraps, disabled tabs are skipped. Enter or Space selects (needed with
`activation="manual"`). Delete closes a closable tab. Because there is no panel, give the content you render
`role="tabpanel"` and `aria-labelledby` yourself when it really is the tabs' panel.

## Common mistakes

- Using `activation="auto"` when selecting is expensive (navigation, a fetch): every arrow press selects. Use
  `"manual"`.
- Forgetting to update `value` in `onSelect`: the strip shows `value`, so the selection would not move.
- Leaving `value` pointing at a hidden or removed tab: nothing is shown as selected (the first enabled tab only
  becomes the Tab stop). Move `value` when you remove the active entry.
- Putting interactive content in `label`: a tab is a button; a nested button or link inside it is invalid. Use
  `tabProps` for events and `closable` for a close mark.
