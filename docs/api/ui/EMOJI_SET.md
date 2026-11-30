`EMOJI_SET` is the list of 36 emoji that a **ReactionPicker** shows by default when it is a grid (`layout="grid"`):
the small emoji keyboard that ChatComposer opens from its emoji button. It covers the everyday range of a chat (faces,
hands, hearts in five colours, celebration, food, sport, music, nature) without the weight of a full Unicode emoji
catalogue, so the panel appears at once and fits a phone screen in a few rows.

## Type and value

`readonly string[]` — 36 emoji strings, in the order they are drawn: faces first (😀 😂 🥰 😍 🤩 😎 🤔 😴 😮 😢 😡 🥳),
then hands (👍 👏 🙏 💪 🤝 👋), hearts (❤️ 🧡 💙 💚 💜), and objects and activities (🔥 ✨ 🎉 ☕ 🍕 ⚽ 🚴 🏃 📸 🎶 📚 🌊 🌲).
Some entries are multi-code-point strings; compare whole strings.

## Who uses it

- `ReactionPicker` with `layout="grid"` and no `emojis` prop.
- `ChatComposer`'s emoji panel, which is exactly that grid: a picked emoji is inserted at the caret.

For the short row of reactions under a message the picker uses **QUICK_REACTIONS** instead.

## Example

```tsx
import { ReactionPicker, EMOJI_SET } from "march/ui";

// a panel without the food and sport entries, for a work chat
const WORK_SET = EMOJI_SET.filter((e) => !["🍕", "⚽", "🚴", "🏃"].includes(e));

function EmojiPanel(props: { insert: (emoji: string) => void }) {
  return <ReactionPicker layout="grid" emojis={WORK_SET} label="Emoji" onPick={props.insert} />;
}
```

## Common mistakes

- Expecting a full emoji keyboard with search and skin tones: this is a fixed short set. For more, pass your own list
  (it can be long; the grid scrolls after about five rows).
- Modifying the array to change every panel: it is shared and typed `readonly`; pass `emojis` to the pickers that need
  a different set.
