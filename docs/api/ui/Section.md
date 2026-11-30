`Section` is a titled block of a page: a heading, an optional line of explanation, optional action buttons at the
right of the heading, and your content underneath. A settings page is typically a stack of Sections ("Profile",
"Security", "Notifications"), each holding a form or a list. It renders a real `<section>` element with an `<h2>`.

## When to use

- A page splits into named parts that share one screen: **Section**.
- The page itself needs a title, breadcrumbs, tabs or page-level actions: **Page** (a Section sits inside it).
- A boxed surface with its own border, padding and footer (a dashboard tile): **Card**.
- A group of fields inside a form, with a `<fieldset>` and `<legend>`: use `<Form sections={[…]}>`, which draws its own
  fieldsets.
- A small uppercase heading inside a menu or side panel: **SectionLabel**.

## How it works

`Section` runs once and returns the element; nothing re-renders. It draws a header only when you give it a `title` or
`actions`, built from a `PanelHeader` (the title as an `h2`, the description under it, the actions at the right). Your
`children` come after the header, in a flex column with a small gap, so stacked blocks space themselves without margins.

`title`, `description` and `class` accept a plain value **or** a function / signal (`title={() => $name}`), and only that
text updates. `actions` is a node, an array of nodes, or `action()` objects: an action becomes a small `ActionButton`
that carries its own permission check, confirmation and busy state, and it is hidden when the user may not run it.
Any other value is drawn as is, so a `<Button>` or a `<Menu>` works too.

The header and its parts have stable classes you can style: `.m-section`, `.m-section-head`, `.m-section-title`,
`.m-section-desc`, `.m-section-actions`.

## Props

- `title` — the heading text (rendered in an `h2`). Without a title or actions there is no header at all.
- `description` — a short, quieter line under the title. It lives in the header, so it only shows when a `title` or
  `actions` are also given.
- `actions` — buttons at the right of the heading: a node, a list, or `action()` objects. Wraps onto a new line on narrow
  screens.
- `class` — extra classes on the `<section>`.
- `children` — the content under the header.

## Example

```tsx
import { Page, Section, Button, Form, action } from "march/ui";

const rotateKey = action("Rotate key", async () => { await fetch("/api/keys/rotate", { method: "POST" }); }, { confirm: "Rotate the API key?" });

export function SecurityPage() {
  let $twoFactor = true;
  return <Page title="Account">
    <Section title="Profile" description="Shown to your teammates.">
      <Form schema={{ name: "text", email: "email" }} onSubmit={(v) => console.log(v)} />
    </Section>

    <Section title="Security" actions={[rotateKey, <Button variant="ghost" on:click={() => { $twoFactor = !$twoFactor; }}>
      {() => ($twoFactor ? "Disable 2FA" : "Enable 2FA")}
    </Button>]}>
      <p>{() => ($twoFactor ? "Two-factor sign-in is on." : "Two-factor sign-in is off.")}</p>
    </Section>
  </Page>;
}
```

## Accessibility and keyboard

The `<section>` has a heading but no `aria-labelledby`, so it is not announced as a named landmark; screen-reader users
move through it by its `h2`. Pages usually have one `h1` (Page's title), so the `h2` keeps the outline correct: do not
nest a Section's title inside another heading level yourself. Actions are real buttons in the Tab order.

## Common mistakes

- Giving only `description`: the header (and so the description) is not drawn. Add a `title`.
- Using it as a card: it has no border or background; wrap the content in a `Card` if you want a surface.
- Putting a `<h2>` in `title` yourself: the title is already an `h2`.
- Reading `title` as a snapshot (`title={$name.peek()}`): use a function (`title={() => $name}`) for a live title.
