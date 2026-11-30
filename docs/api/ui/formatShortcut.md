`formatShortcut(event)` reads a `keydown` event and tells you which formatting tool, if any, the key combination stands for:
Ctrl or Cmd with B means `"bold"`, with I means `"italic"`, and so on. It returns the tool name, or `undefined` when the
keys are not a formatting shortcut. RichTextEditor and MarkdownEditor use it; use it in your own editor to get the same
shortcuts as the built-in ones.

## When to use

- You build an editor on FormatToolbar and want Ctrl/Cmd+B, I, E, K and the list shortcuts to work like in RichTextEditor.
- You want to show which shortcut triggers which tool: read **FORMAT_KEYS** (the other direction).
- You want your own key bindings: write your own handler; this function knows only the fixed set below.

## How it works

It is a pure function. It returns `undefined` unless the platform's main modifier is held (Ctrl on Windows and Linux,
Cmd on macOS, through `isMod`) and Alt is not. Then:

- Without Shift: `B` is `"bold"`, `I` is `"italic"`, `E` is `"code"`, `K` is `"link"`.
- With Shift: `X` is `"strike"`, `7` is `"ol"`, `8` is `"ul"`, `9` is `"quote"`. It also accepts the characters those
  digit keys produce on common layouts (`&`, `*`, `(`) and the physical digit keys (`Digit7`, `Digit8`, `Digit9`), so
  the shortcuts work on keyboards where Shift+7 is not "7".
- Letters are matched in lower case, so Caps Lock does not matter.

It does not call `preventDefault()` and does not run the tool. Your handler decides: call `event.preventDefault()` so the
browser does not use the key (Ctrl+K and Ctrl+E would otherwise focus the address bar or search in some browsers) and then run
the tool.

## Parameters

- `e` - a `KeyboardEvent`.

## Returns

A `FormatTool` name, or `undefined`.

## Example

```tsx
import { formatShortcut } from "march/ui";

export function Notes() {
  let $log = "";

  const apply = (tool: string) => ($log = `apply ${tool}`);

  return (
    <div
      contenteditable
      on:keydown={(e: KeyboardEvent) => {
        const tool = formatShortcut(e);
        if (tool) {
          e.preventDefault(); // keep the browser from using the key
          apply(tool);
        }
      }}
    >
      Press Ctrl+B ({$log})
    </div>
  );
}
```

## Common mistakes

- Forgetting `preventDefault()`: the browser's own action runs as well.
- Expecting `Alt` combinations or headings: RichTextEditor handles Alt+0 / 2 / 3 on its own; this function does not.
- Calling it on `keyup`: use `keydown`, the event you can cancel.
