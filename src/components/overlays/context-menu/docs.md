# ContextMenu

The menu that opens where you right-click, where you hold a finger (long press), or with Shift+F10 / the Menu key on
the focused element. It draws the same
items as `Menu` — plain items, actions, separators, shortcuts — with the same roving keyboard; `items` receives the
element that was clicked, so one menu can offer different entries for different targets.

```tsx
<ContextMenu items={(target) => [{ label: "Copy", shortcut: "mod+c", onSelect: copy }, "-", { label: "Delete", danger: true, onSelect: remove }]}>
  <ul class="files">…</ul>
</ContextMenu>
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `items` | `(target, point) => MenuItem[]` | — | entries for this opening |
| `when` | `(target) => boolean` | — | return false to keep the browser menu |
| `label` | string | — | accessible name of the menu |
| `longPress` | `boolean` / ms | `true` (500 ms) | a touch / pen hold opens the menu (the mouse has the right click); a finger that moves first scrolls the page as usual |
| `preview` | `boolean` / selector / `(target) => element` | `true` | the held item lifts out of a dimmed, blurred page as a copy (default: the nearest `[data-m-lift]`, `li`, row, option, list item, ListRow, Card or chat bubble); `false`: no lift |
| `haptic` | `boolean` / kind | `true` (`"medium"`) | a haptic when a hold opens it (march/behaviors/haptic) |
| `motion` | `boolean` | `true` | the lift movement; `false` (or reduced motion): the copy appears at once |
| `menuClass` | ClassProp | — | extra class on the floating menu panel (`.m-menu`) |
| `class` | ClassProp | — | extra class on the host around the children (it adds no box: `display: contents`) |
| `children` | node | — | the area that answers the right-click |

Every text, icon, shortcut and colour of the menu comes from your `items` (the `MenuItem` of `Menu`), so there is
nothing built in to replace: `<ContextMenu items={items} menuClass="files-menu" label="File actions">…</ContextMenu>`.

```tsx
<ContextMenu items={actionsFor} preview=".photo" haptic="heavy" longPress={400}>
  <Grid>{photos.map((p) => <Image class="photo" src={p.src} />)}</Grid>
</ContextMenu>
```

## Long press

On touch the hold opens the menu at the finger; the browser's own long-press menu event that may follow is swallowed,
so the menu opens once. The lifted copy (`aria-hidden`, `inert`, ids removed) sits in its own layer under the menu,
scaled up with a deep shadow over a dimmed, blurred page, and leaves with the menu (Escape, a choice, a press outside).

## Accessibility

The panel is a `menu` of `menuitem`s; the first item takes focus, ↑ ↓ Home End move, Enter runs, Escape closes and
returns focus to where it was. Shift+F10 and the Menu key open it at the focused element, so it never needs a pointer.

## Composed of

Menu (`menuPanel()`: the same panel, entries and keys), which is a Popover (floating panel, positioning, Portal layer).
The long press is its own module (hold.ts, loaded when the menu mounts; march/ui does not carry it): the swipe behavior's hold (`swipeable` with `holdMs`), the haptic behavior, a layer (`openLayer`) for the lifted copy
and the motion engine (`play`: scale and opacity).
