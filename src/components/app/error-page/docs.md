# ErrorPage

The full-page state when a page cannot be shown: `404` (not found), `500` (broken), `maintenance`, `offline` and
`forbidden`. Each kind has its own drawn illustration that moves a little (a pin floating over a path that runs out, a
machine whose gear still turns, gears over a striped barrier, a plug and socket drifting apart, a lock on a shield), the
code, a title, a line of text and the next steps. A 404 can carry a search box, maintenance a countdown to its end, a
500 the error's details to open and copy with a request id. Built on Empty (the column and its actions).

```tsx
<ErrorPage kind="404" onSearch={(q) => navigate(`/search?q=${encodeURIComponent(q)}`)} />
<ErrorPage kind="500" requestId={id} details={error} onRetry={() => users.refetch()} />
<ErrorPage kind="maintenance" eta={endsAt} />
<ErrorPage kind="forbidden" contactHref="mailto:help@example.com" size="section" headingLevel={2} />
<ErrorPage kind="offline" illustration={<img src="/art/offline.svg" alt="" />} actions={["retry", <Button href="/saved">Saved pages</Button>]} />
```

`march/errors` has its own `ErrorPage` (the boundary that shows the page-level AppError); this one is the drawn page
itself: put it inside that boundary's place or a route's fallback.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `kind` | `404` `500` `maintenance` `offline` `forbidden` / accessor | `404` | the defaults of every part follow it |
| `code` | string / number / `false` | 404, 500, 503, —, 403 | the big code |
| `title` | string | per kind | the heading |
| `text` | node | per kind | the line under the title |
| `illustration` | node / `false` | the kind's drawing | your own picture; mark parts with `data-m-move` (and `data-m-delay`) to animate them |
| `actions` | list of `home` `back` `retry` `contact` and nodes / `false` | per kind | the next steps; the first is the primary button |
| `homeHref` | href | `/` | where "home" goes |
| `contactHref` | href | — | where "contact" goes (`mailto:`, `https://`, a route) |
| `onContact` | `() => void` | — | "contact" as a button; without it and `contactHref` the step is left out |
| `onRetry` | `() => unknown` | reload when pressed | a returned promise keeps the button busy |
| `onBack` | `() => void` | `history.back()` | |
| `onSearch` | `(query) => void` | — | shows a SearchBox; called on Enter |
| `eta` | Date / epoch ms / ISO text | — | maintenance end: "Back in about 12:04" ticks every second |
| `onEtaEnd` | `() => void` | — | once, when the countdown reaches zero |
| `details` | Error / text | — | a Disclosure with the details in a CodeView (copy) |
| `requestId` | string | — | shown with a copy button, and the first line of the details |
| `detailsOpen` | boolean | `false` | |
| `texts` | `{ home, back, retry, contact, search, details, requestId, error, eta(time), etaDone }` | translated | |
| `headingLevel` | `1` `2` `3` | `1` | |
| `size` | `page` `section` | `page` | `page` fills the screen's height, `section` sits in a card or panel |
| `motion` | `subtle` / `none` `false` / `(art, kind) => …` | `subtle` | |
| `class` | class | — | |
| `children` | node | — | more content under the actions |

`m:color` gives it a colour token instead of the kind's own (404 accent, 500 danger, maintenance warn, offline info).

## Accessibility

The page is a `section` named by its heading (`aria-labelledby`), the drawing is `aria-hidden` (the title and text say
what happened), the code reads as "Error 404". The countdown is `role="timer"`, so it is not read out every second.
Back's arrow mirrors in RTL. The buttons are links where they go somewhere (home, contact).

## Motion

On the motion engine (`play`, WAAPI): the drawing's marked parts loop softly (drift, bob, blink, spin, float, puff,
slide; they pause with "pause all" and the global speed applies), and the content rises in one line after another.
`motion={false}` / `"none"` or reduced motion keep everything still; your own `(art, kind) => …` gets the drawing.

## Composed of

Empty, Button, SearchBox, Disclosure, CodeView, CopyButton
