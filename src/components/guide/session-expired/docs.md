# SessionExpired

The "your session has expired" screen. A small drawing that moves a little on the motion engine (an hourglass that
ran out, a laptop handing over to a phone, an access card under a stop stamp), why it happened (`expired`, signed in
`elsewhere`, `revoked`), who was signed in, a note that unsaved work is kept, and "Sign in again": a hook whose promise
keeps the button busy and whose rejection shows an error line. Three looks: a full `page`, an `overlay` (a Dialog
over the app that cannot be dismissed) and an `inline` card. With `watch` it appears by itself when
`march/managers/session` says the session expired; that module is loaded only then. UI only: signing in is your app's
job.

```tsx
import { SessionExpired } from "march/guide";

<SessionExpired reason="expired" account="ayse@example.com" keepsWork onSignIn={() => auth.signIn()} />
```

Over the app, as soon as the session manager's deadline passes:

```tsx
<SessionExpired look="overlay" watch onSignIn={() => auth.signIn().then(() => session().start())}>
  <Button variant="ghost" href="/switch-account">Use another account</Button>
</SessionExpired>
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `reason` | `expired` · `elsewhere` · `revoked` / accessor | `expired` | title, text and drawing follow it |
| `look` | `page` · `overlay` · `inline` | `page` | full screen, an undismissable Dialog, or a Card |
| `open` | `boolean` / accessor | `true` | shown while true |
| `watch` | `boolean` | `false` | shown while `session().expired()` (march/managers/session, loaded lazily) |
| `onSignIn` | `() => unknown` | | "Sign in again"; a promise keeps it busy, a rejection shows the error line |
| `account` | `string` / accessor | | "You were signed in as …" |
| `keepsWork` | `boolean` · `string` / accessor | | the note that unsaved work is kept (your own text with a string) |
| `keepsIcon` | icon · `null` | a disk | the note's icon |
| `labels` | `{ title, text, signIn, account(name), keeps, error }` | translated, per reason | every text |
| `illustration` | node · `false` | the reason's drawing | your own drawing (parts with `data-m-move` loop too) |
| `motion` | `subtle` · `none` · `false` · `(art, reason) => …` | `subtle` | the drawing's loops and the content's entrance |
| `dialogMotion` | `scale` · `fade` · `rise` · `none` | `scale` | the overlay's entrance |
| `headingLevel` | `1` · `2` · `3` | 1 (page), 2 (inline) | |
| `class` | | | on the root (the dialog panel in the overlay) |
| `children` | node | | more steps after the button ("Use another account") |

## Accessibility

The page and the card are a `section` named by their heading; the overlay is a modal Dialog named by its title,
without a × and closed by neither Escape nor the scrim, with focus on "Sign in again". The drawing is `aria-hidden`
(the text says what happened). The button is `aria-busy` while the hook runs; a failure shows an Alert. With reduced
motion or `motion={false}` the drawing stays still and the content appears without movement.

## Composed of

Empty (the column of the page and the card), Card (the inline look), Dialog (the overlay), Button (Sign in again),
Alert (the error line).
