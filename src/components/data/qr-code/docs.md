# QrCode

A QR code drawn as SVG from `march/qr` (the encoder: numeric, alphanumeric and UTF-8 byte modes, error correction L–H,
versions 1–40, the mask with the lowest penalty). Modules can be square, rounded or dots, the three finder "eyes" have
their own shape and colour, and a logo sits in a cleared centre (the error correction goes up to H by itself). By default
the code is dark on a light card in both themes, so every scanner reads it. A new value reveals in a wave from the
centre while the old code fades out; reduced motion shows it at once.

```tsx
<QrCode value="https://hadi.app/i/7Q2" logo="/logo.svg" shape="rounded" eyes="rounded" caption="Scan to join" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` | string / accessor | — | the text to encode |
| `ecc` | `L` `M` `Q` `H` | `M` (`H` with a logo) | error correction |
| `size` | number | 192 | px |
| `shape` | `square` `rounded` `dot` | `square` | module shape |
| `eyes` | `square` `rounded` `circle` | `square` | finder pattern shape |
| `color` | ColorToken | text colour | modules |
| `eyeColor` | ColorToken | `color` | finder patterns |
| `background` | `paper` `theme` `none` | `paper` | paper keeps dark-on-light in dark mode |
| `margin` | number | 2 | quiet zone in modules |
| `logo` | string / node / false | — | image address or your own node in the middle |
| `logoSize` | number | 0.22 | share of the code (0.1–0.3) |
| `caption` | node | — | under the code (`figcaption`) |
| `label` | string | "QR code: …" | accessible name |
| `fallback` | node / `(error) => node` / false | message | when the text does not fit |
| `onError` | `(error) => void` | — | the text cannot be encoded |
| `onCode` | `(matrix) => void` | — | the matrix of each new code (version, size, mask) |
| `motion` | boolean / `"none"` | true | all motion |
| `reveal` | NamedMotion | wave | a new code appears: false, `pop` `fade` `slide` `rise`, `{ duration, easing, stagger }` or `(el, phase) => play(…)` |
| `leave` | NamedMotion | fade | the old code leaves |
| `appear` | boolean | true | reveal on the first draw too |
| `class` | string | — | on the root (`m-qr`; parts `m-qr-card`, `m-qr-svg`, `m-qr-band`, `m-qr-eye`, `m-qr-logo`, `m-qr-caption`) |

`march/qr` itself: `qr(text, { ecc, minVersion, maxVersion, mask })` returns `{ size, modules, version, ecc, mask, mode }`;
`qrPath(code, { margin, shape, filter })` gives an SVG path for your own drawing (canvas, PDF, a print sheet).

## Accessibility

The card is `role="img"` with "QR code: <value>" as its name (`label` changes it); the SVG and the logo are decorative.
A text that does not fit shows a status message instead (`fallback`).

## Motion

The default reveal pops six bands of modules from the centre outwards, then the eyes land with an overshoot and the
logo pops last. On a value change the old code fades out while the new one reveals. Each is replaceable (`reveal`,
`leave`) or off (`motion={false}`); reduced motion, global speed and pause apply (motion engine).

## Composed of

Picture (the logo).
