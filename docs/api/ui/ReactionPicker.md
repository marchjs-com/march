`ReactionPicker` lets a person pick an emoji: either a small pill of quick reactions that pops up under a message
(❤️ 😂 😮 😢 🙏 👍), or a grid of emoji that serves as the emoji panel of a message field. It draws the emoji as buttons,
marks the one the person already chose, moves focus with the arrow keys and tells you the choice through `onPick`.
Opening, closing and storing the reaction stay in your code, so the same picker works in a chat, under a post, on a
photo or in a composer.

## When to use

- Reacting to a message or a post with one emoji: **ReactionPicker** (row layout).
- An emoji keyboard to insert emoji into text: **ReactionPicker** with `layout="grid"` (ChatComposer uses exactly this).
- A single heart toggle with a count: **LikeButton**.
- Choosing an icon (not an emoji) for a setting: **IconPicker**.
- A full chat with reactions already wired: **ChatThread** opens a ReactionPicker under a message for you.

## How it works

`ReactionPicker` runs once and returns `<div class="m-react" role="toolbar">`. The buttons inside are one reactive
block: when `emojis` or `layout` changes, the buttons are drawn again. A new `selected` keeps the buttons (and the
focus) and only updates their pressed state.

- The list is `emojis`, or by default **QUICK_REACTIONS** (6) in a row and **EMOJI_SET** (36) in a grid.
- The emoji equal to `selected` gets `is-on` (a soft accent circle) and `aria-pressed="true"`; the others
  `aria-pressed="false"`.
- In a row, `onMore` adds a round "+" IconButton at the end (not in a grid).
- Pressing an emoji calls `onPick(emoji)`. The picker does not close or hide itself; you remove it (or keep it) in
  `onPick`.
- When it appears, it pops in on the motion engine: the pill scales from 94 % with a spring and the first 12 emoji rise
  in one after another. It runs only if the element is in the document right after creation; `pop={false}` turns it
  off, and reduced motion is respected by the engine.
- A grid is a CSS grid of 40 px cells that scrolls after about five rows (max height 13 rem); the number of columns
  follows the width.
- The colour of the picked circle and the focus ring is brand blue, or the colour given with `m:color`.

## Props

- `onPick` (required) — `(emoji) => void`, called with the pressed emoji.
- `emojis` — the emoji offered; plain array or accessor. Default as described above.
- `selected` — the person's current reaction (shown pressed). `null` / `undefined` for none.
- `layout` — `"row"` (default, a pill) or `"grid"` (a panel).
- `onMore` — `() => void`; shows a "+" at the end of a row (open a bigger panel from it).
- `pop` — `false` disables the pop-in animation. Not reactive.
- `label` — accessible name of the toolbar. Default "Reactions" (translated).
- `emojiLabel` — `(emoji) => string`, the accessible name of each emoji button. Default: the emoji itself, which screen
  readers read by its Unicode name.
- `moreLabel` — accessible name of the "+" button. Default "More emoji".
- `moreIcon` — your own icon or node for the "+" button.
- `class` — extra classes on the root.

## Example

```tsx
import { ReactionPicker, Popover, IconButton } from "march/ui";
import { smile } from "march/icons";

const NAMES: Record<string, string> = { "❤️": "Love", "😂": "Funny", "😮": "Wow", "😢": "Sad", "🙏": "Thanks", "👍": "Like" };

function ReactControl(props: { mine: () => string | null; react: (emoji: string | null) => void }) {
  return <Popover placement="top" trigger={<IconButton icon={smile} label="React" />}>
    {(close) => <ReactionPicker selected={props.mine} emojiLabel={(e) => NAMES[e] ?? e}
      onPick={(emoji) => {
        // pressing your current reaction again removes it
        props.react(emoji === props.mine() ? null : emoji);
        close(true); // close the panel, focus back on the React button
      }} />}
  </Popover>;
}
```

## Accessibility and keyboard

The picker is a `toolbar` with one Tab stop (roving focus): Tab enters on the selected emoji (or the first) and the next
Tab leaves the picker. In a row, Left / Right move between the emoji and the "+" (mirrored in right-to-left pages,
wrapping at the ends), Home / End jump to the first / last. In a grid, the arrow keys move by column and row, Home / End
go to the start / end of the row, Page Up / Page Down move ten rows; they stop at the edges. Enter and Space press the
focused emoji. Each emoji is a native button with `aria-pressed`; the emoji glyph itself is `aria-hidden`, and the name
comes from `emojiLabel` (or the emoji).

## Common mistakes

- Expecting the picker to close after a pick: close your Popover (or remove the picker) inside `onPick`.
- Passing a different `emojis` array on every read (`emojis={() => [...list]}`) when nothing changed: every new array
  redraws all the buttons, and the focused one loses focus. Keep a stable array.
- Using `onMore` with `layout="grid"`: the "+" is only drawn in a row.
- Forgetting `emojiLabel` in a localized app: screen readers then read the emoji's English Unicode name in some
  systems; give names in the user's language.
