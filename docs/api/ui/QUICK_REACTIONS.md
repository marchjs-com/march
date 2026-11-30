`QUICK_REACTIONS` is the list of six emoji that a **ReactionPicker** offers by default in its row layout: ❤️ 😂 😮 😢 🙏 👍.
These are the reactions people use most under a chat message or a post, so the picker can stay a small pill that fits
above or below a message bubble. It is a plain constant, not a setting: changing it does not change the pickers. It is
exported so you can reuse the same set elsewhere (show the same six in your own menu, check whether an emoji is a
"quick" one) and build your own list from it.

## Type and value

`readonly string[]` — six emoji strings, in the order they are drawn: `["❤️", "😂", "😮", "😢", "🙏", "👍"]`. Some are
multi-code-point strings (the heart includes a variation selector), so compare whole strings, never single characters.

## Who uses it

- `ReactionPicker` with `layout="row"` (the default) and no `emojis` prop.
- ChatThread opens such a picker under a message, so its quick reactions are this list.

For the larger emoji panel the picker uses **EMOJI_SET** instead (`layout="grid"`).

## Example

```tsx
import { ReactionPicker, QUICK_REACTIONS } from "march/ui";

// the same six, plus a team-specific one at the end
const TEAM_REACTIONS = [...QUICK_REACTIONS, "🚀"];

function MessageReactions(props: { mine: string | null; react: (emoji: string) => void }) {
  return <ReactionPicker emojis={TEAM_REACTIONS} selected={props.mine} onPick={props.react} />;
}
```

## Common mistakes

- Trying to change the default by pushing into the array: it is typed `readonly` and shared by every picker. Pass your
  own list through `emojis` instead.
- Expecting localized names: the strings are emoji only. Give ReactionPicker an `emojiLabel` function when you want
  screen readers to say "Heart" rather than the emoji's built-in name.
