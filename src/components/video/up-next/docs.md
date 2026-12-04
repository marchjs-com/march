# UpNext

The next-episode card of a streaming player, shown during the credits. A glass card with the next item's thumbnail (a
play glyph over it), title, subtitle, length and a short description, a **Play now** and a **Cancel** button, and a thin
accent countdown bar along its bottom edge. The countdown runs on the motion engine (global speed and "pause all" act
on it); at 0 it calls `onPlay` (`autoplay`, default on). Hovering the card or moving focus into it holds the countdown;
Esc cancels.

```tsx
<UpNext open={() => player.time() > 1290} item={{ title: "The Lighthouse", subtitle: "S1 · E4", image: "/e4.jpg", duration: 2580 }}
  seconds={10} onPlay={(it) => queue.next()} onCancel={() => $dismissed.set(true)} />
```

Inside a `VideoPlayer` / `StreamPlayer` it sits in the overlay layer; put it in any positioned box otherwise. Pair it
with `SkipButton hide={["credits"]}` so the two never show together.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `item` | `{ title, subtitle?, image?, description?, duration? }` | — | `duration` in seconds |
| `open` | accessor | — | each opening restarts the countdown |
| `seconds` | number | `10` | countdown length |
| `paused` | accessor | — | holds the countdown (hover / focus inside hold it too) |
| `autoplay` | boolean | `true` | `onPlay` at 0; `false` stops at 0 |
| `onPlay` | `(item) => void` | — | Play now, the thumbnail or the end of the countdown |
| `onCancel` | `() => void` | — | Cancel or Esc |
| `image`, `description`, `ring`, `cancelButton` | boolean | `true` | turn a part off (`ring`: the countdown bar) |
| `labels` | `{ playNow, cancel, upNext, countdown(s), announce(s) }` | `t` texts | every text |
| `motion` | rise, slide, fade, `false` | rise | the entrance; reduced motion: none |
| `class` | class | — | parts: `m-upnext-card`, `m-upnext-media`, `m-upnext-glyph`, `m-upnext-title`, `m-upnext-sub`, `m-upnext-desc`, `m-upnext-count`, `m-upnext-play`, `m-upnext-cancel`, `m-upnext-bar` |

## Accessibility

A labelled region ("Up next") with real buttons. A hidden polite status says "Next episode in 10 seconds" when the card
opens and "… in 5 seconds" once more, never every second; the visible number is hidden from screen readers. Focus
inside holds the countdown so keyboard and screen-reader users are never rushed; Esc cancels. The thumbnail is a
pointer shortcut only (the Play now button is the keyboard path). RTL: the placement and the slide direction mirror.
