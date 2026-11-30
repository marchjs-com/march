`VerifiedMark` is the small "verified account" badge shown right after a name: next to a post's author, in a profile
header, in a user row of a search result. It tells people that the account is who it says it is. It draws a blue badge
with a tick, sized to sit on the text line, and gives it an accessible name ("Verified") so screen-reader users get the
same information as sighted users.

## When to use

- Marking a person, organisation or page as verified beside its name: **VerifiedMark**.
- A status or category label with text ("Admin", "New"): **Badge**.
- A presence dot on an avatar (online, away): **StatusDot**.
- A generic success tick in a form or a list: an icon (`check`) or **CheckMark**; the verified badge has a specific
  meaning and should not be reused for "done".

## How it works

`VerifiedMark` runs once and returns `<span class="m-verified-mark">` holding the icon. It is an inline element that
aligns with the middle of the text, does not shrink in a flex row, and takes the size of a text line.

- Icon: the built-in `badgeCheck` glyph by default; `icon` replaces it with another icon from `march/icons`, a text or a
  node (wrapped in `m-verified-mark-own`).
- Size: `sm` 16 px (default, beside body text), `md` 20 px (beside a heading), `lg` 24 px.
- Colour: brand blue (falling back to the theme's info colour). The common prop `m:color` sets another colour for the
  whole mark.
- Name: `role="img"` with `aria-label` = `label`, or "Verified" (translated) when `label` is not given or is an empty
  string. `label={false}` makes it decorative: no role, no name, `aria-hidden="true"`.
- Other attributes (`title`, `id`, `data-*`) go to the span; `title` is a simple way to give sighted mouse users the
  same word as a hover hint.

## Props

- `label` — accessible name. Default "Verified". `false`: decorative, hidden from screen readers. Accepts an accessor.
- `icon` — your own icon (from `march/icons`), text or node instead of the badge.
- `size` — `"sm"` (default), `"md"`, `"lg"`.
- `class` — extra classes on the mark.
- Any other attribute is passed to the mark.

## Example

```tsx
import { VerifiedMark, Avatar } from "march/ui";
import { shieldCheck } from "march/icons";
import { If } from "march";

function AuthorLine(props: { user: { name: string; photo?: string; verified: boolean; official: boolean } }) {
  return <div class="author">
    <Avatar name={props.user.name} src={props.user.photo} size="sm" decorative />
    <b>{props.user.name}</b>
    <If when={props.user.verified}>
      <VerifiedMark title="Verified account" />
    </If>
    {/* an organisation: own icon, own colour, own name */}
    <If when={props.user.official}>
      <VerifiedMark icon={shieldCheck} m:color="brand-green" label="Official organisation" />
    </If>
  </div>;
}
```

## Accessibility and keyboard

With its default name a screen reader reads the line as "Deniz Kaya, Verified, image" (the exact wording depends on the
reader). Keep the default unless your own words are clearer ("Verified organiser"). Use `label={false}` only when the
text next to it already says the account is verified, otherwise the information is lost for screen-reader users. The
mark is not focusable and has no keyboard behaviour; the `title` hint is for mouse users only.

## Common mistakes

- Writing `color="brand-green"`: `color` is not a prop and is dropped. Use the common prop `m:color="brand-green"`.
- Setting `label={false}` by habit "because it is an icon": the badge is the only place that says "verified", so it
  needs its name.
- Placing it inside the link or button of the name and also naming that control: the mark's name then becomes part of
  the control's name only if the control has no `aria-label` of its own.
- Using it as a general success icon: people learn that the blue tick means a verified account.
