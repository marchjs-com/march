`isMac()` answers one question: is this an Apple device (macOS, iPhone, iPad), where `⌘` is the primary modifier key
instead of `Ctrl`? March uses it to resolve the `mod` key in shortcuts and to choose between `⌘K` and `Ctrl+K` in labels.

## When to use

- Choosing text or an icon that depends on the platform's primary modifier ("Press ⌘ to…" vs "Press Ctrl to…").
- Handling a pointer or keyboard event yourself with the primary modifier: `isMod(e)` already treats Ctrl or ⌘ as
  pressed, so you often do not need `isMac` at all.
- Showing a shortcut: use `formatKey()`, which calls `isMac()` for you.

## How it works

It reads `navigator.userAgentData.platform` when the browser has it, otherwise `navigator.platform`, and tests the text
against `mac`, `iphone`, `ipad` and `ipod` (case-insensitive). Without a `navigator` (a server, a test without a DOM)
the text is empty and the result is `false`. Nothing is cached: every call reads the platform again, and it is not
reactive.

## Returns

`true` on Apple platforms, `false` everywhere else.

## Example

```tsx
import { isMac } from "march/ui";

function ModifierHint() {
  // shown once; the platform does not change while the page is open
  const mod = isMac() ? "⌘" : "Ctrl";
  return <p class="hint">Hold {mod} and click to select several rows.</p>;
}
```

## Common mistakes

- Using it to decide what a key press does: handle `e.ctrlKey || e.metaKey` (`isMod(e)`), so external keyboards and
  remapped keys still work.
- Calling it during server rendering and keeping the answer for the browser: on a server it is always `false`.
