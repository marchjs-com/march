`AuthLayout` is the full-page frame for sign-in, sign-up and password-reset screens. It gives you a centred form column
with a heading and a footer, and, if you supply `aside`, a branded showcase panel beside it (a gradient mesh with a grid,
a headline, a short pitch and a few highlight rows). You provide the form as children; the layout does the rest and
needs no styling from you.

## When to use

- Any "before you are inside the app" screen: sign in, register, forgot password, invite accepted: **AuthLayout**.
- The page of an app after sign-in: use `AppShell` or `Page`.
- A small sign-in dialog over an existing page: a `Dialog` with a `Form` is lighter.

## Props

- `brand`: usually a `<Brand />`. Shown above the form column, and on the showcase side when `aside` is given. In the split
  layout it appears on the aside on wide screens and above the form on narrow ones, never twice.
- `title`: the heading of the form column (an `h1`). Accepts text, a node or an accessor.
- `subtitle`: one short line under the title.
- `aside`: turns on the **split layout** and fills the showcase side: `{ headline, text, points, foot }`. `headline` is an
  `h2`, `text` a paragraph, `points` a list of `{ icon, title, text }` highlight rows, `foot` small text at the bottom
  (a copyright line, a quote). Every field is optional. Without `aside` the layout is a single centred column.
- `footer`: content under the form: links ("Forgot password?"), legal text.
- `class`: extra classes on the root.
- `children`: the form itself (inputs, buttons).

## How it works

AuthLayout renders a `<main>` containing the optional `<aside>` (with decorative mesh and grid, hidden from assistive
technology) and a `<section>` with the form column: brand, heading, your children, footer. With `aside`, the root gets
the `m-auth-split` class: two columns on wide screens. Under about 960 px the aside is hidden by CSS and the brand moves
above the form, so phones see only the form. Everything is static markup; only `title`, `subtitle` and `class` accept
accessors that update later. `aside` and `footer` are read once.

## Example

```tsx
import { AuthLayout, Brand, Form } from "march/ui";

export const SignIn = () => (
  <AuthLayout
    brand={<Brand mark="O" name="Orbit" />}
    title="Welcome back"
    subtitle="Sign in to your workspace"
    aside={{
      headline: "Everything in one place",
      text: "Plan, ship and review without leaving the page.",
      points: [{ icon: "✓", title: "Secure by default", text: "Two-factor sign-in and audit log." }],
      foot: "© 2026 Orbit",
    }}
    footer="By signing in you accept the terms of use."
  >
    <Form
      schema={{ email: { type: "email", label: "Email", required: true }, password: { type: "password", label: "Password", required: true } }}
      submitLabel="Sign in"
      onSubmit={(v) => api.signIn(v)}
    />
  </AuthLayout>
);
```

## Common mistakes

- Putting a second `<h1>` in the children: the layout already renders the `title` as the page's `h1`.
- Expecting the aside content on phones: it is hidden under ~960 px, so keep anything essential in the form column.
- Wrapping it in another page shell: it is a whole page (`<main>`), not a section.
