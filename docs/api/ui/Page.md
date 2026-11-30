`Page` is the frame of one screen of an app: the heading, an optional line under it, a row of action buttons, the
breadcrumb trail, a Back button, and tabs, with your content below. It also writes the heading into the browser tab's
title. Use one `Page` per route, so every screen of the app has the same structure and the same look.

## When to use

- Each screen of an admin or app: "Users", "Invoice 1042", "Settings".
- A titled block **inside** a page: **Section** (an `h2` with a description and actions).
- A page whose frame is repeated with the same defaults (narrow forms, a tabbed settings area): make a kind with
  `Page.extend({ narrow: true })`.
- The shell around pages (navigation, header, footer): **Layout** / **AppShell**; a `Page` sits inside it.
- A marketing page or a landing: plain HTML; you do not need an app title bar.

## How it works

`Page` builds on **Layout**. Inside one it adds its own pieces to it; on its own it renders the default Layout around
itself first.

- It draws a header with the **breadcrumbs** (lazy-loaded, only for pages that have a trail), then a title bar with the
  Back button, the `h1` title, the subtitle and the actions, and then the body: your children, and below them the
  **tabs** when you gave `tabs`.
- `title` is also written to `document.title` through the Layout's `titleTemplate` (for example `"%s · Acme"`), and the
  previous title is restored when the page goes away. Pass `documentTitle={false}` to leave it alone. Only a string
  title is written to the document.
- `actions` go through `ActionButton`: an `action()` the user may not run is hidden.
- `back` is a path (a link), `true` (browser history back) or a function.
- `corners`, `features` and `layout` hand content to the surrounding Layout for as long as this page is shown (a filter
  panel in `aside`, a floating button in a corner); it is removed when the page is.
- All values (`title`, `subtitle`, `breadcrumbs`, `tabs`) can be plain values or accessors and stay live.

## Props

- `title` — the heading (required): text, a node, or a function returning one.
- `subtitle` — a short line under the title.
- `actions` — buttons at the right of the title bar: an array of `action()` objects or elements.
- `breadcrumbs` — `[{ label, href? }]`; the last item is the current page and has no `href`.
- `back` — a path string, `true`, or a function. Adds a round Back button before the title.
- `tabs` — tab definitions under the content (see `Tabs`); `tabsQuery` keeps the active tab in that URL query
  parameter, so a reload or a shared link opens the same tab.
- `narrow` — a narrower, centred column (forms, settings).
- `documentTitle` — `false` to keep the document title unchanged. Default true.
- `layout` — `{ top, header, nav, aside, footer }` content for the surrounding Layout.
- `corners`, `features` — floating controls and Layout features for this page only. `features={{ name: false }}` turns
  the layout's feature of that name off while the page is shown.
- `class` — extra classes on the root.
- any other attribute is passed to the root `<div>`.

## Example

```tsx
import { Page, Section, action } from "march/ui";

const invite = action("Invite user", () => api.invite(), { can: "users.invite", key: "mod+i" });

function UsersPage() {
  return <Page
    title="Users"
    subtitle="People who can sign in to this workspace"
    breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Users" }]}
    actions={[invite]}
  >
    <Section title="Active" description="Signed in during the last 30 days">
      <p>…</p>
    </Section>
  </Page>;
}

// one kind of page for every settings screen
export const SettingsPage = Page.extend({ narrow: true, tabsQuery: "tab" });
```

## Accessibility and keyboard

The title is the only `<h1>` of the screen, so keep it unique per route. The breadcrumb trail is a labelled navigation
("Breadcrumb"); the last item is the current page. The Back button is a real button or link with the label "Back". Tabs
are the standard tab pattern (arrow keys move between them).

## Common mistakes

- Passing a function title that returns a node and expecting it in the browser tab: only strings are written to
  `document.title`.
- Using two Pages at once on a route: both write the document title and the last one wins.
- Giving the last breadcrumb an `href`: it is the current page; leave it without one.
- Building your own `MySettingsPage` that wraps Page to change defaults: use `Page.extend`, which keeps live props
  live.
