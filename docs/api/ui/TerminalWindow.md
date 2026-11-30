`TerminalWindow` is a **`Terminal` inside a movable, resizable `Window`**: a floating console the person can drag, resize,
snap to an edge, minimise, maximise and close, with the title bar of a Windows, Mac or HADİ-style window. The terminal fills
the window.

## When to use

- A console that should float over a page or an app (a developer console, a help desk shell, a demo "terminal app").
- A "desktop" with several windows: put windows inside a container that gives them room.
- If the terminal is part of the page's layout (a docked panel), use **Terminal** directly.

## How it works

`TerminalWindow` is a thin wrapper: it splits its props in two. The window's own props go to `Window`: `title` (default
`"Terminal"`), `icon` (default a terminal glyph), `chrome` (the look: `"hadi"` default, `"mac"`, `"windows"`), `x`, `y`,
`width` (default 560), `windowHeight` (default 340), `minWidth` (default 280), `minHeight`, `state` and `onStateChange`
(normal / minimised / maximised), `open` and `onClose`, `minimizable`, `maximizable`, `closable`, `movable`, `resizable`,
`snap`, and `class`. Every other prop goes to the inner `Terminal` (`commands`, `prompt`, `scheme`, `welcome`, `fallback`,
`ref`...), whose `height` is set to `100%` so it fills the window.

- **Live props stay live.** Each prop is forwarded as a reactive getter, so a signal for `scheme`, `prompt`, `chrome` or
  `open` keeps working on both sides.
- **`persist`** keys both: the terminal's history is saved under `m.term.<persist>` and the window's position and size under
  `term.<persist>`.
- Event props (`onClose`, `onStateChange`, `ref`...) are passed as they are.
- A window moves inside its nearest positioned ancestor, so put it in a container with `position: relative` when you
  want it to float; see `Window` for how it positions itself.

See **Terminal** for the commands, output tools and keyboard; everything there applies unchanged.

## Props

All of `TerminalProps` plus: `title`, `icon`, `chrome`, `x`, `y`, `width`, `windowHeight` (px), `minWidth`, `minHeight`,
`state`, `onStateChange`, `open`, `onClose`, `minimizable`, `maximizable`, `closable`, `movable`, `resizable`, `snap`.

## Example

```tsx
import { TerminalWindow, Button, ansi } from "march/ui";

function Desk() {
  let $open = false;
  return <div style="position:relative;min-height:420px">
    <Button on:click={() => { $open = true; }}>Open console</Button>
    <TerminalWindow
      open={$open} onClose={() => { $open = false; }}
      title="Console" chrome="mac" x={40} y={60} width={520} windowHeight={300}
      persist="desk-console" welcome="[info] type help" prompt="~ "
      commands={{ time: (_a, io) => io.print(ansi.cyan(new Date().toLocaleTimeString())) }} />
  </div>;
}
```

## Common mistakes

- Giving `height` to a `TerminalWindow` and expecting the window to resize: use `windowHeight`; the terminal's height is
  always `100%`.
- Not setting `open` and then wondering how to show it again: without `open` the close button removes the window until it is rendered again; control it with `open`
  and `onClose`.
- Putting it in a container without `position: relative`: `x` and `y` are then measured against another ancestor.
