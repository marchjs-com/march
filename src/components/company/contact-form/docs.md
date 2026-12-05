# ContactForm

"Get in touch" with the office beside it. The form has the name, the e-mail, an optional phone, a topic to choose, the
message and a privacy consent. Everything is checked when sent: errors appear under the fields and the first wrong
field is focused (and gives a small shake). Sending runs `onSubmit`, a promise: the button spins, a failure shows an
Alert with its message, and success turns the form into a thank-you with a drawn check and "Send another message".
Beside it: a MapView with the office marker, the address, the opening hours and direct phone and e-mail links.

The map draws no outside tiles by itself: give your tile source through `map` (`tiles`, `renderTile`, `attribution`),
and allow its host in your CSP. Without tiles it shows the marker on a plain map, which needs no CSP change.

```tsx
import { ContactForm } from "march/company";

<ContactForm onSubmit={(m) => api.contact(m)} topics={["Sales", "Support", "Press"]}
  location={{ lng: 29.026, lat: 40.99, label: "HADİ" }} address={["Moda Cd. 12", "Kadıköy, İstanbul"]}
  hours={["Mon–Fri 09:00–18:00"]} phone="+90 216 000 00 00" email="hello@example.com" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `onSubmit` | `({ name, email, phone, topic, message }) => unknown \| Promise` | | a rejection shows its message |
| `topics` | `string[]` | | the topic field |
| `location` | `{ lng, lat, label }` | | the map |
| `address` / `hours` | `string[]` | | lines |
| `phone` / `email` | `string` | | direct links |
| `map` | MapView props | | tiles, attribution, zoom… |
| `phoneField` | `boolean` | `false` | |
| `consent` | `string \| false` | a privacy line | |
| `minLength` | `number` | `10` | shortest message |
| `labels` | every field, error and message | translated | every text |
| `motion` | `boolean \| "none"` | `true` | thank-you pops, the check draws, a wrong field shakes |
| `class` | | | |

## Accessibility

Every field has a visible label (Field) and its error is tied to it; required fields are marked. The first wrong field
gets focus. The consent is a real checkbox with its text as the label. The thank-you is a status, so the success is
read out. The map is MapView: a named map with a keyboard-reachable marker.

## Composed of

Field, TextInput, Textarea, ChoicePicker, Checkbox (form), Button (send, links), Alert (failure), CheckMark (thanks),
MapView (office).
