`PanelHeader` is the bar across the top of a panel: the strip with an icon, a title, maybe a second line, some buttons
on the far side and a close "×". Almost every boxed area of an app has one: a dialog, a drawer, a card, a board column,
a code editor, a settings section, a floating window. Instead of every one of them laying out its own flex row,
truncating its own long titles and drawing its own close button, March draws them all with this one component, so they
look and behave the same. `Card`, `Dialog`, `Popover`, `Kanban` and `Window` use it inside; you use it when you build a
panel of your own. With `as="footer"` the same bar sits under a panel (status text on one side, buttons on the other).

## When to use

- The top bar of a panel you build yourself (a side panel, an editor pane, a list with a title and actions):
  **PanelHeader**.
- A card or dialog: give `Card` / `Dialog` their `title` and actions; they already draw a PanelHeader.
- The header of a whole page (page title, breadcrumbs, primary action): the header of **Page**, not this.
- A row of tool buttons with no title: **Toolbar**.
- The thin strip of status texts at the very bottom of an editor: **StatusBar**.

## How it works

`PanelHeader` runs once and returns one element (`<header>` by default) laid out as a flex row. From start to end it
holds: `lead`, `icon`, a titles block (`title` above `subtitle`), `meta`, the free content you pass as children, the
`actions`, and the close button. Each part is drawn only when you give it; a part given as `false` (for example
`subtitle={hasDraft && "Draft"}`) counts as not given. Whether a part exists is decided when the bar is created; the
**content** of `title`, `subtitle`, `meta` and `actions` is live, so `title={() => $name}` updates the text in place.

The titles block takes the free space and long text is cut with an ellipsis, so the actions are never pushed out of
the bar. `actions` and the close button are pushed to the end side (the right in LTR, the left in RTL).

Props it does not know (`onPointerDown`, `onKeyDown`, `onDblClick`, `role`, `tabindex`, `aria-*`, `id`, `data-*`) go
to the root element, and `ref` gives you the root. That is how a window makes its title bar the drag handle: the bar
receives the pointer events. The close button stops its own `pointerdown` and `click` from reaching the bar, so pressing
"×" never starts a drag or triggers the bar's double click.

## Props

- `title` — the title, text or node, or an accessor. Drawn in an `<h3>` (a `<span>` in a footer); change it with
  `titleAs` (`"h1"`…`"h6"`, `"span"`, `"div"`, `"p"`) to fit the heading levels of your page.
- `titleId` — an `id` for the title element, so the panel can point to it with `aria-labelledby`.
- `subtitle` — a second, smaller and muted line under the title. Live.
- `icon` — an icon before the title: an icon object from `march/icons`, an icon name, an emoji or a node. It takes the
  accent colour when the bar has an `m:color`.
- `lead` — a node before everything else: a back button, a status dot, a drag grip.
- `meta` — right after the title: a count, a badge, a status ("12", `<Badge>Beta</Badge>`). Live.
- `actions` — the end side: buttons, a menu. Nodes or an accessor that returns them.
- `children` — free content between the titles and the actions: tabs, a search box, filter chips.
- `onClose` — giving it shows the close button; it is called with the click's `MouseEvent`.
- `close` — `false` hides the close button even when `onClose` is set; an icon or node replaces the "×"; `true` shows
  it without `onClose` (then clicking does nothing, so pair it with `onClose`).
- `closeLabel` — accessible name and tooltip of the close button. Default "Close", translated.
- `size` — `"sm"`, `"md"` (default) or `"lg"`: minimum height (2.25 / 2.75 / 3.25 rem), padding and title size.
- `divider` — `true` draws a rule between the bar and the content (above the bar in a footer).
- `sticky` — `true` keeps the bar at the top of a scrolling panel (at the bottom for a footer), on the surface colour.
- `tone` — `"plain"` (default) or `"muted"`: the tinted bar used over editors and code blocks.
- `drag` — `true` marks the bar as a drag handle: no text selection, and touch gestures go to your handlers instead of
  scrolling the page.
- `align` — `"center"` (default) or `"start"`: the parts align to the top of a tall bar.
- `as` — `"header"` (default), `"footer"` or `"div"`. The footer form has a smaller, muted title.
- `ref` — called with the root element.
- `class` — extra classes on the root (`.m-panel-header`). `partClass` adds a class to one part:
  `{ titles, title, subtitle, meta, actions }`, for a host component that keeps its own class names.
- `size`, `sticky`, `divider`, `tone`, `drag`, `align` and `class` accept accessors and stay live.

## Events

`onClose(e)` for the close button. Any DOM event prop (`onClick`, `onDblClick`, `onPointerDown`, `onKeyDown`) is set on
the root bar.

## Example

```tsx
import { PanelHeader, Button, Badge, IconButton } from "march/ui";
import { fileText, refresh } from "march/icons";

function FilePanel(props: { name: () => string; changes: () => number; reload: () => void; save: () => void; close: () => void }) {
  return <section class="panel" aria-labelledby="file-title">
    {/* the title and the count follow the signals; the bar stays at the top while the body scrolls */}
    <PanelHeader
      icon={fileText}
      title={props.name}
      titleId="file-title"
      subtitle={() => (props.changes() ? "Unsaved changes" : "Saved")}
      meta={<Badge>{props.changes()}</Badge>}
      actions={[
        <IconButton icon={refresh} label="Reload" on:click={props.reload} />,
        <Button size="sm" variant="primary" on:click={props.save}>Save</Button>,
      ]}
      onClose={props.close}
      sticky
      divider
    />
    <div class="panel-body">…</div>
    {/* the same bar under the panel */}
    <PanelHeader as="footer" divider title="Line 12, column 4" actions={<Button size="sm" on:click={props.save}>Apply</Button>} />
  </section>;
}
```

## Accessibility and keyboard

The root is a real `<header>` / `<footer>` and the title a real heading, so screen-reader users can jump to it; give
the panel `aria-labelledby={titleId}` to name it. The close button is an IconButton with an accessible name. The bar
itself is not focusable; pass `tabindex="0"` (and a `role` such as `"toolbar"`) when it must take keyboard input, as a
window title bar does; it then shows a focus ring.

## Common mistakes

- Passing a title that is empty at first and filled later as `title={$name || undefined}`: if no title exists when the
  bar is created, the title element is never made. Pass an accessor and let it return an empty string instead.
- Writing your own close button into `actions`: use `onClose`, which also keeps "×" from starting a drag.
- Leaving every bar as `<h3>` in a page whose outline needs other levels: set `titleAs`.
- Expecting `as="footer"` to place the bar: it only changes the look; put it after the content yourself.
