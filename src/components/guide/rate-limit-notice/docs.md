# RateLimitNotice

"Too many attempts. Try again in 0:42." The wait after a 429, a locked sign-in or a "send the code again" limit, with
its countdown and the action it holds back. It counts down from `retryAfter` (seconds from now, such as a
Retry-After header, or the `Date` it ends) or from a `march/managers/rate` quota that ran out, on an injected clock. A
ring (inline) or a bar (banner) runs down with it. The buttons and fields inside are disabled until then and point at
the notice with `aria-describedby`; when the time comes the notice clears itself, gives them back, calls `onReady`
and says "You can try again now." once.

```tsx
import { RateLimitNotice } from "march/guide";
import { Button } from "march/ui";

let $retry: number | null = null
const signIn = async () => { const r = await api.signIn(values); if (r.status === 429) $retry = r.retryAfter }
<RateLimitNotice retryAfter={$retry} onReady={() => $retry = null}>
  <Button type="submit" on:click={signIn}>Sign in</Button>
</RateLimitNotice>
```

A quota from the rate manager drives it by itself, and a banner sits above a form:

```tsx
import { rateLimit } from "march/managers/rate";
const otp = rateLimit().quota("otp", { limit: 3, per: "1m" });
<RateLimitNotice quota={otp} look="banner" tone="danger" labels={{ title: "Too many codes" }}>
  <Button on:click={() => otp.take() && sendCode()}>Send the code again</Button>
</RateLimitNotice>
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `retryAfter` | `number` (seconds) · `Date` · `null` / accessor | | a new value starts a new wait; `null` / 0 clears it |
| `quota` | `Quota` (march/managers/rate) | | while it has nothing left, waits for `resetIn()` |
| `now` | `() => number \| Date` | `Date.now` | the clock (server time, a test clock; one that reads a signal moves at once) |
| `look` | `inline` · `banner` | `inline` | a line next to the action, or an Alert above a form |
| `indicator` | `ring` · `bar` · `false` | ring inline, bar in a banner | what runs down; `false`: text only (inline keeps a small clock) |
| `tone` | `warn` · `danger` · `info` · `neutral` | `warn` | |
| `guard` | `boolean` | `true` | disable the buttons and fields inside until the wait is over |
| `onReady` | `() => void` | | once, when the wait is over |
| `labels` | `{ message(time, seconds), title, ready }` | translated | every text |
| `icon` | icon · `null` | the tone's (banner), a clock (inline without meter) | |
| `motion` | `rise` · `fade` · `none` · `false` · `(el, shown) => playback` | `rise` | how the notice comes and goes; the ring and bar run smoothly unless off |
| `class` | | | |
| `children` | node | | the action it guards |

## Accessibility

The countdown text is not a live region (it would be read every second); a separate polite region says the message
once when a wait starts and "You can try again now." once when it ends. Guarded buttons and fields are `disabled`
(elements with `role="button"` get `aria-disabled`) and `aria-describedby` the notice, so a screen reader hears why they
do not work; both are given back exactly as they were. The banner is an Alert with `role="note"`. The ring and bar are
decorative (`aria-hidden`): the text says the time. With reduced motion or `motion={false}` nothing slides and the ring
jumps a second at a time.

## Composed of

Alert (the banner), ProgressRing (the ring), Progress (the bar), LiveStatus (the polite announcement).
