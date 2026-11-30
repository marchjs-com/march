`LED_SPRITE_NAMES` is the list of the built-in pixel drawings of `march/led`, as an array of strings. Every name works
as `<PixelSprite sprite="…">`, as an `{ emoji: "…" }` scene in LedBoard and as a `:name:` token inside LED text
(PixelFont, LedBoard, `layoutText`). The drawings are March's own, 8 × 8 LEDs each, colored by their palette, with
features drawn as holes so they still read on a single-color screen.

The 30 names: `heart`, `heartbeat`, `smile`, `wink`, `sad`, `laugh`, `star`, `sun`, `moon`, `cloud`, `rain`, `bolt`,
`fire`, `drop`, `note`, `bell`, `check`, `cross`, `arrow-right`, `arrow-left`, `arrow-up`, `arrow-down`, `coffee`,
`rocket`, `flower`, `thumbs-up`, `cat`, `home`, `gift`, `sparkle`. Animated ones (several frames): `heartbeat`, `rain`,
`fire`, `coffee`, `rocket`, `sparkle`.

## When to use

- Building a picker or a gallery of the available drawings (sprites you add with `defineSprite` join the list) (an emoji menu for an LED sign editor).
- Validating a name that came from users or data before showing it: an unknown name silently falls back to the heart
  in PixelSprite and stays plain text in LED text.

## How it works

It is a plain array computed once, when the module loads, from the built-in sprite table. It is not reactive and it
is not updated by `defineSprite`: sprites you register later work everywhere by name, but they are not in this list.
Keep your own list next to your `defineSprite` calls if you need one.

## Example

```tsx
import { For } from "march";
import { PixelSprite, LED_SPRITE_NAMES } from "march/led";
import { Button } from "march/ui";

function EmojiPicker(props: { onPick: (name: string) => void }) {
  return <div class="emoji-grid">
    <For each={LED_SPRITE_NAMES}>{(name) =>
      <Button variant="ghost" title={name()} on:click={() => props.onPick(name())}>
        <PixelSprite sprite={name()} pitch={4} bloom={false} label={name()} />
      </Button>}
    </For>
  </div>;
}
```

## Common mistakes

- Pushing into the array to "register" a drawing: that only changes the list. Use `defineSprite`.
- Expecting a sprite added with `defineSprite` to appear here.
