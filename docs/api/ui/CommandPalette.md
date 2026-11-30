`CommandPalette` is the "search everything" dialog of an app: press Ctrl+K (⌘K on a Mac), type a few letters, and jump
to a page or run an action without hunting through menus. It searches three kinds of things you registered once:
commands (`registerCommands`), pages (`registerPages`, usually your routes or NavMenu items) and `action()` objects. It
forgives typos, shows the shortcut of each row, and can add an "Ask" row that sends the query to your own intent search
(an AI or server endpoint) when the local results are weak.

## When to use

- An app with many pages and actions where people know what they want but not where it lives: **CommandPalette**, with a
  `PaletteButton` in the header as the visible way in.
- A search field that filters one list on the page (users, products): use **SearchBox** with your list; the palette is
  for navigation and commands across the whole app.
- A menu of a few fixed items: **Menu** or **Dropdown**.

## How it works

Only a small shell is in your first download: it registers the shortcut and holds the open state. The dialog (search,
typo-tolerant ranking, rows) is a separate chunk loaded the first time the palette opens; `preloadPalette()` and
`PaletteButton` fetch it earlier. Render `<CommandPalette />` once, high in the app. If you only call `openPalette()`
and never render it, a default palette is mounted for you, without your props.

The list of entries is reactive: it follows the registered commands, actions and pages (entries can come and go
with a user's permissions or the current page). A command is hidden when its `hidden` is true, when its `can` check
fails, or when an `action()` is not `visible()`. Typing ranks entries by title, keywords and group with typo
tolerance; with an empty box the first `limit` entries are shown in registration order, grouped under headings
("Actions", "Commands", "Pages" unless the entry has its own `group`).

Picking a row closes the palette, then runs the entry: your `run`, or for an entry with only an `href`, a client-side
navigation (a full page load if the router is unavailable). `onRun(entry)` is called afterwards.

**The Ask row.** When you pass `ask`, a last row "Ask: “query”" appears whenever something is typed. Pressing Enter on it
runs `ask(query)`. It also runs by itself, after `askDelay` ms (600), when the query has at least 3 characters and the
best local match is weak. `ask` returns `{ results: [{ id, reason?, href?, title? }] }`: `id` points to a registered
command, page or action (shown with your `reason` as a hint under "Suggested"), or give an `href` (and `title`) to
open a link. Stale answers are dropped if the person kept typing; a failure shows "Ask failed — press Enter to retry".

## Props

- `ask` — `(query) => Promise<{ results?: AskResult[] } | null | undefined>`. Your intent search. Without it there is no
  Ask row.
- `askDelay` — ms before `ask` runs by itself on weak results. Default 600.
- `placeholder` — placeholder of the search field. Default "Search pages and commands…" (translated). Accepts a getter.
- `shortcut` — the toggle shortcut. Default `"mod+k"`; `false` registers none (open it with `openPalette()` / a
  `PaletteButton`). It works while typing in fields too.
- `limit` — the most local results. Default 50.
- `commands` — extra commands for this palette only (the same shape as `registerCommands`).
- `onRun` — called with the `PaletteEntry` (`{ id, title, group, sub?, keywords?, icon?, shortcut?, href?, run }`) that
  ran; use it for analytics.
- `labels` — your own texts: `{ dialog, search, results, empty, hint, suggested, asking, askFailed, ask(query) }`. Any
  you leave out use the translated built-in text.
- `hint` — the line of key hints under the list: `true` (default text "↑↓ to move · Enter to open · Esc to close"),
  `false` (none) or your own content.
- `empty` — your own content for "no results" instead of the text from `labels.empty`.
- `askIcon` — icon of the Ask row. Default sparkles; `false` none.
- `class` — extra class on the dialog (the dialog also has `m-palette`).

## Example

```tsx
import { CommandPalette, PaletteButton, registerCommands, registerPages } from "march/ui";
import { plus } from "march/icons";

// Register once, anywhere; the returned function removes them (done automatically with the owner)
registerPages([
  { id: "home", title: "Dashboard", href: "/", group: "Go to" },
  { id: "billing", title: "Billing", href: "/billing", group: "Go to", keywords: "invoice plan payment" },
]);
registerCommands([
  { id: "doc.new", title: "New document", group: "Document", icon: plus, shortcut: "mod+alt+n", run: createDocument },
]);

function App() {
  return <>
    <header><PaletteButton label="Search…" /></header>
    <Routes />
    {/* An optional AI intent search: type "where do I see my invoices" and get Billing suggested */}
    <CommandPalette
      ask={async (q) => ({ results: (await api.intent(q)).map((r) => ({ id: r.id, reason: r.why })) })}
      onRun={(entry) => track("palette", entry.id)} />
  </>;
}
```

## Accessibility and keyboard

A modal `Dialog` with a labelled search field that controls a `listbox`; the field keeps focus and points at the
highlighted row with `aria-activedescendant`. ↑ / ↓ move (looping), PageUp / PageDown move by 8, Enter runs, Escape closes
at once (the field's own Escape would only clear the text) and focus returns to where it was. Group headings are
presentational; shortcuts are drawn as `kbd`.

## Common mistakes

- Rendering `<CommandPalette />` in several places: each registers the shortcut; render one and open it from elsewhere
  with `openPalette()`.
- Registering a command without a `run` or `href`: it appears but does nothing.
- Writing a `ask` that returns ids not registered anywhere: those rows are dropped unless they carry an `href`.
- Putting a heavy search into `ask` and expecting it per keystroke: it runs only on Enter or after the delay with at
  least 3 characters.
