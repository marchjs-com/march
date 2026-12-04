`QrCode` draws a QR code for a text (a link, a ticket number, a Wi-Fi string, a two-factor secret) as crisp SVG. The
encoder is `march/qr`: it picks the mode (numeric, alphanumeric or UTF-8 bytes), the smallest version that fits and the
mask with the lowest penalty, exactly as the standard says, so every phone camera reads the result. On top of that the
component gives the code a look: square, rounded or dotted modules, finder "eyes" in their own shape and colour, a logo in
a cleared centre, a caption, and a light card behind it so it stays scannable in dark mode.

## When to use

- A link or code people scan with a phone: an invite, a ticket, a table menu, a Wi-Fi card, a 2FA setup screen.
- Only the matrix, to draw on a canvas, in a PDF or on a print sheet: call `qr()` and `qrPath()` from `march/qr`.
- Reading QR codes with the camera: that is `Camera` with the `qr` mode (march/capture), not this component.

## How it works

`value` is read live; every change encodes again. The new code is added on top of the old one: the old SVG fades out
while the new one reveals in a wave from the centre (six bands of modules pop outwards, then the eyes land with a small
overshoot, then the logo). With motion off or reduced motion the code is swapped at once.

- **Error correction.** `ecc` defaults to `"M"` (about 15 % of the code can be damaged). A `logo` covers the middle, so
  then the default is `"H"` (30 %); the modules under the logo are left out, and the logo box is `logoSize` of the code.
- **Contrast.** `background="paper"` (default) keeps dark modules on a light card in both themes, because many scanners
  cannot read light-on-dark codes. `"theme"` uses the page colours, `"none"` draws no card.
- **Quiet zone.** `margin` is the empty border in modules (default 2). On a busy background give the standard's 4.
- **Too long.** A text that does not fit in version 40 shows `fallback` (default a short message) and calls `onError`
  with the RangeError.

## Props

- `value` — the text to encode (string or accessor).
- `ecc` — `"L" | "M" | "Q" | "H"`; `size` — px (default 192); `margin` — modules (default 2).
- `shape` — `"square" | "rounded" | "dot"`; `eyes` — `"square" | "rounded" | "circle"`.
- `color`, `eyeColor` — theme tokens for the modules and the eyes; `background` — `"paper" | "theme" | "none"`.
- `logo` — an image address or your own node; `logoSize` — 0.1 to 0.3 (default 0.22).
- `caption` — text or a node under the code; `label` — the accessible name (default "QR code: <value>").
- `fallback`, `onError` — what happens when the text does not fit; `onCode(matrix)` — the encoded matrix each time.
- `motion`, `reveal`, `leave`, `appear` — the reveal and the swap: each is `false`, a preset (`"pop"`, `"fade"`,
  `"slide"`, `"rise"`), `{ duration, easing, stagger }` or your own `(el, phase) => play(…)`.

## Example

```tsx
import { QrCode } from "march/data";

function Invite(props: { code: string }) {
  return <QrCode value={`https://hadi.app/i/${props.code}`} logo="/logo.svg" shape="rounded" eyes="rounded"
    color="brand-blue" caption="Scan to join the group" />;
}
```

## Common mistakes

- Light modules on a dark background (`background="theme"` in dark mode): some scanners fail. Keep the default paper.
- A big logo with a low `ecc`: the code no longer reads. Leave `ecc` unset with a logo (it becomes H) and keep
  `logoSize` at 0.3 or below.
- Encoding very long texts: the code gets dense and hard to scan from a distance. Encode a short link instead.
