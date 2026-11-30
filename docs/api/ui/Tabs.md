`Tabs` splits one area into several views that share the same place on screen: "General / Members / Billing" on a
settings page, "Code / Preview" in an editor, "Overview / Activity" on a profile. It draws a strip of tab buttons and,
under it, the panel of the active tab. Only the active panel exists in the DOM: switching tabs disposes the old panel
(its effects and listeners are cleaned up) and creates the new one. Tabs can carry an icon, a count badge, an
"unsaved" dot and a close mark, and `query="tab"` keeps the active tab in the address so a reload or a shared link
opens the same tab.

## When to use

- Peer views of the same subject that people switch between, one visible at a time: **Tabs**.
- A tab strip that drives something else (a router outlet, a chart, a side view): **TabList**.
- An editor's vertical icon bar for side views: **ActivityBar**.
- Two to four options that change a value rather than a view (Day / Week / Month): **Segmented** or
  **ButtonGroup**.
- Sections people should be able to read one after another: headings on one page, or **Accordion**.
- Ordered stages of a task: **Steps** / **Stepper**.

## How it works

Tabs runs once. You describe tabs either as data (`tabs={[{ id, label, content }]}`) or as `<Tab>` children; both
end up as the same list. The list is reactive: an accessor for `tabs`, or `<Tab>` children produced by a `.map()`,
add and remove tabs live, and labels, badges, `disabled` and `hidden` may be accessors.

- **Which tab is active.** The first of these that names an enabled, visible tab: the `query` parameter of the
  address, `value`, the last tab chosen inside the component. If none matches, the first enabled tab is active.
- **Controlled or not.** Without `value`, Tabs keeps the active tab itself. With `value` it shows that id and calls
  `onChange(id)` / `setValue(id)` when another tab is chosen; `bind:value={$tab}` wires both. Choosing the tab that
  is already active calls nothing.
- **The panel.** `content` is a node or a function. A function is called when the tab becomes active, inside the
  panel's owner, so a `query()` or an effect in it lives exactly as long as the tab is shown.
- **URL.** With `query="tab"` and an app router, choosing a tab writes `?tab=id` (through `setQuery`) and the address
  decides the active tab. Without a router the parameter is read once at start and not written.
- **Motion.** By default the panel rises in once when it first appears. `"fade"`, `"rise"` and `"slide"` play on
  every switch (`slide` comes from the side of the new tab, mirrored in RTL); a function `(panel, dir)` lets you
  animate yourself (`dir` 1: a later tab, -1: an earlier one). Reduced motion skips switch animations.

## Props

- `tabs` — `TabSpec[]` or an accessor: `{ id, label, content?, icon?, badge?, dirty?, closable?, title?, disabled?,
  hidden? }`. Without it, the `<Tab>` children are used.
- `value` — the active id (value or signal); `bind:value` works.
- `onChange`, `setValue` — `(id) => void`, called when a different tab is chosen.
- `query` — a URL query parameter name that stores the active tab.
- `label` — accessible name of the tab list.
- `variant` — `"line"` (default, underlined) or `"pill"` (a rounded switch, the active tab raised).
- `activation` — `"auto"` (default: arrow keys select) or `"manual"` (arrows move focus, Enter / Space select).
- `panel` — `false` draws only the tab bar; you show the content elsewhere.
- `actions` — content at the end of the bar, outside the tab list (a "+" button, a menu).
- `onClose` — `(id) => void`, called by a closable tab's × and by Delete. You remove the tab from your list.
- `closeIcon` — your own close mark. `labels` — `{ close?, dirty? }`: the × tooltip and the dot's name.
- `tabProps` — `(tab) => attributes`: extra attributes and events on each tab button (drag, context menu, classes).
- `indicator` — `false` removes the underline of the active tab.
- `motion` — `"none"`, `"fade"`, `"rise"`, `"slide"` or `(panel, dir) => void`.
- `class` — extra class on the root. The accent comes from `m:color`.

## Example

```tsx
import { Tabs, Tab } from "march/ui";

function ProjectSettings(props: { pending: () => number }) {
  return <Tabs query="tab" label="Project settings" motion="slide">
    <Tab id="general" label="General"><GeneralForm /></Tab>
    {/* the badge follows the accessor; 0 hides it */}
    <Tab id="members" label="Members" badge={props.pending}><MemberList /></Tab>
    <Tab id="danger" label="Danger zone" title="Owners only"><DangerZone /></Tab>
  </Tabs>;
}

// data form, controlled, with closable editor tabs
function EditorTabs(props: { files: () => { path: string; changed: boolean }[]; close: (p: string) => void }) {
  let $active = "README.md";
  return <Tabs bind:value={$active} variant="pill" onClose={props.close}
    tabs={() => props.files().map((f) => ({
      id: f.path, label: f.path, dirty: f.changed, closable: true, content: () => <Editor path={f.path} />,
    }))} />;
}
```

## Accessibility and keyboard

The strip is a `tablist` (named by `label`) of `tab` buttons with `aria-selected` and `aria-controls`; the panel is a
`tabpanel` labelled by the active tab and focusable, so Tab moves from the strip into the content. Only the active tab
is a Tab stop. ← / → move between tabs (mirrored in right-to-left text), Home / End jump to the ends, focus wraps, and
disabled tabs are skipped. With `activation="auto"` moving also selects; with `"manual"` press Enter or Space.
A closable tab closes with Delete (announced through `aria-keyshortcuts`); the × itself is a pointer shortcut hidden
from assistive technology, and the "unsaved" dot has an accessible name.

## Common mistakes

- Giving `content` a heavy node instead of a function: the node is built when you write the list, even if the tab is
  never opened. Use `content: () => <Heavy />`.
- Setting `value` without updating it in `onChange`: the active tab is what `value` says, so clicks seem to do nothing.
- Expecting `onClose` to remove the tab: it only reports the request; remove the entry from your list.
- Keeping state inside a panel and expecting it to survive switching: the panel is disposed. Hold it outside.
- Using `query` without a router and expecting the URL to change: without a router it is only read at start.
