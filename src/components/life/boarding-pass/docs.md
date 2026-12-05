# BoardingPass

A ticket to show at the gate. A band in the carrier's colour with its name, the number and the status (on time,
boarding — it pulses —, delayed, gate changed, cancelled, departed); the two big codes with their cities and times,
joined by a dashed arc the plane (or train, or bus) rides to the trip's `progress`; the facts in a row (passenger,
date, gate, boarding, seat, zone, class); a stub behind a perforation with the QR code to scan. "Show the back" turns
the card over to its details and notes. "Add to wallet" is a hook: making the wallet file is yours.

```tsx
import { BoardingPass } from "march/life";

<BoardingPass passenger="Ayşe Yılmaz" carrier="HADİ Air" number="HD 204" date="2026-12-12"
  from={{ code: "IST", city: "İstanbul", time: "09:40" }} to={{ code: "NAV", city: "Nevşehir", time: "11:05" }}
  gate="B12" boarding="09:10" seat="12A" zone="2" status="boarding" />
<BoardingPass mode="train" color="brand-purple" progress={$progress} onWallet={() => saveWalletFile()} … />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `passenger` | `string` | — | |
| `carrier` / `number` | `string` | | |
| `from` / `to` | `{ code, city, time }` | — | |
| `date` | ISO date · `Date` | | |
| `gate` · `seat` · `boarding` · `zone` · `cabin` · `terminal` | `string` | | a missing fact is left out |
| `code` | `string` | number, route, date, seat, name | the QR code's text |
| `status` | `on-time` `boarding` `delayed` `gate-change` `cancelled` `departed` | `on-time` | |
| `statusText` | `string` | | "Delayed 25 min" |
| `mode` | `flight` `train` `bus` | `flight` | the vehicle on the arc |
| `color` | theme token | the accent | the band and the seat |
| `progress` | `0–1` | `0.5` | where the vehicle is on the arc (live tracking moves it) |
| `details` / `notes` | `{ label, value }[]` / `string` | | the back |
| `side` | `"front"` · `"back"` | `"front"` | `bind:side` |
| `onWallet` | `() => void` | | shows "Add to wallet" |
| `labels` | `{ passenger, date, gate, boarding, seat, zone, cabin, terminal, more, front, wallet, code(n), status: { … }, route(from, to) }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | the vehicle flies, the card flips, boarding pulses |
| `class` | | | |

## Accessibility

The pass is an article named with its carrier, number, route and status. The route is an image named "From İstanbul
to Nevşehir"; the QR code is named "Boarding code HD 204". The status is a word, not only a colour. The hidden face is
`aria-hidden`; the flip buttons are named "Show the back" / "Show the front".

## Composed of

QrCode (the code), Badge (status), Button (wallet), IconButton (flip), KeyValue (the back).
