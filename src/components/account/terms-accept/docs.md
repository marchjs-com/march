# TermsAccept

Scroll-to-accept terms: the text sits in a scroll box (any children, or `sections` of title and text), a thin line
above it shows how far it has been read (the furthest point counts), "Scroll to the end" takes the reader there, and
**Accept** (or, in a sign-up form, the "I have read and accept the terms" checkbox) unlocks only once the end has been
seen. The end is a sentinel watched with an IntersectionObserver, and the scroll position counts too, so the wheel,
touch and the keys (the box is focusable: arrows, Page Down, End) all unlock it; a text short enough to fit is read at
once. The version and the date are shown, print and download are your hooks, and accepting is announced and calls
`onAccept(version)` (busy while its promise runs, its error shown).

```tsx
import { TermsAccept } from "march/account";

<TermsAccept title="Terms of Service" version="3.2" updated="2026-12-01"
  sections={[{ title: "1. Using the service", body: "…" }, { title: "2. Your data", body: "…" }]}
  onAccept={(version) => api.acceptTerms(version)}
  onDownload={() => api.termsPdf("3.2")} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `title` | node / text | | the heading (and the region's name) |
| `sections` | `{ title, body }[]` / accessor | | the terms, when there are no children |
| `children` | | | the terms' content |
| `version` | `string` | | shown, and passed to `onAccept` |
| `updated` | `Date \| ms \| ISO` | | "Updated 1 Dec 2026" |
| `mode` | `button` · `checkbox` | `button` | an Accept button, or the checkbox of a sign-up form |
| `requireScroll` | `boolean` | `true` | locked until the end was seen |
| `accepted` | `boolean` / accessor | | already accepted: the accepted note (or a ticked box) |
| `onAccept` | `(version) => unknown` | | accepting; busy and error from its promise |
| `onChange` | `(accepted) => unknown` | | checkbox mode: true after accepting, false when unticked |
| `onDecline` | `() => unknown` | | a Decline button |
| `onPrint`, `onDownload` | `() => unknown` | | Print and Download buttons in the heading |
| `height` | CSS length | `18rem` | the scroll box's height |
| `now` | `() => Date \| number` | real time | the clock of "Accepted on …" |
| `labels` | `TermsAcceptLabels` | translated | every text (`version(v)`, `updated(date)`, `accepted(date)` …) |
| `icons` | `{ toEnd, accepted, print, download }` | glyphs | own icons, `false` hides one |
| `motion` | `rise` · `fade` · `none` · `false` · `(el, state) => playback` | `rise` | the unlock and the accepted note; off also makes "Scroll to the end" jump |
| `class` | | | |

## Accessibility

The part is a `section` named by its title (or "Terms"). The text is a focusable `region` named "Terms text", so
keyboard users scroll it with the arrows, Page Down and End, which unlocks Accept like the wheel. The reading line is
a named `progressbar` ("Read", percent). While locked, Accept (or the checkbox) is disabled and described by "Read to the
end to accept.", with the "Scroll to the end" button next to it. Accepting is announced politely ("Terms accepted");
a hook error shows in an Alert (`role="alert"`). With reduced motion or `motion={false}` nothing moves and "Scroll to
the end" jumps instead of gliding.

## Composed of

Progress (the reading line), Button (Accept, Decline, Scroll to the end), Checkbox (checkbox mode), IconButton (print,
download), Alert (hook errors), LiveStatus (the spoken result).
