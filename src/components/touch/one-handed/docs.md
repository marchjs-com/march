# OneHanded

One-handed mode for phone layouts (reachability). The wrapped app slides down so its top half comes within the
thumb's reach. A swipe down on the bottom edge zone, a double tap on the handle, the optional floating button or
`bind:active` turn it on; a tap on the empty top area, a swipe up on the edge zone or Escape bring it back.

```tsx
<OneHanded bind:active={$reach} side="end" button>
  <MyApp />
</OneHanded>
```

The element is the screen: give it a height (a phone layout's full height, or a `DevicePreview`). The app inside keeps
its own scrolling.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `active` / `bind:active` | `boolean` / accessor | `false` | on or off; with `setActive` it is controlled |
| `onActiveChange` | `(active) => void` | | after any trigger |
| `offset` | `number` | `0.42` | how far the app slides: a fraction of the height (≤ 1) or px |
| `side` | `none` · `start` · `end` · `left` · `right` | `none` | narrows the app toward the thumb (start / end mirrored in RTL) |
| `narrow` | `number` (0.6–1) | `0.86` | the narrowed app's scale |
| `swipe` | `boolean` | `true` | swipe down / up on the bottom edge zone |
| `handle` | `boolean` | `true` | the handle: double tap (Enter / Space from the keyboard) |
| `button` | `boolean` | `false` | a floating toggle button at the bottom end corner |
| `icon` | icon / node | chevron | the button's icon |
| `guide` | `boolean` / accessor | `false` | the thumb-zone heat over the screen: easy, ok and hard reach |
| `zone` | `number` (px) | `28` | height of the bottom edge zone |
| `threshold` | `number` (px) | `24` | swipe distance that toggles (a quick flick counts too) |
| `disabled` | `boolean` / accessor | `false` | the triggers do nothing (an active mode can still be turned off) |
| `labels` | `{ on, off, toggle, handle, back, hint, easy, ok, hard }` | translated | every text |
| `motion` | `boolean` / `{ duration, easing }` | `true` | `false` snaps; reduced motion snaps too |
| `class`, `children` | | | |

```tsx
<OneHanded side="left" narrow={0.8} offset={260} guide={$designing} labels={{ hint: "Back up" }} motion={{ duration: 260, easing: "spring" }}>…</OneHanded>
<OneHanded swipe={false} handle={false} button icon={hand}>…</OneHanded>
```

## Accessibility

The handle is a toggle button (`aria-pressed`) that Enter / Space flip, the empty top area is a real button ("Back to
full screen"), Escape returns, and "One-handed mode on / off" is announced in a polite live region. The guide is
decorative (`aria-hidden`). With reduced motion (or `motion={false}`) the app moves without a slide.

## Composed of

IconButton (the floating button). The swipe behavior (`swipeable`, `rubberBand`: edge swipe and double tap), the motion
engine (`play`: transform only), the chevron glyphs.
