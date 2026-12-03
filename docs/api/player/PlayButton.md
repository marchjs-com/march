`PlayButton` is the play and pause button of a player. The icon morphs between the triangle and the two bars on the motion engine (one path, point by point), the press gives a small spring, and a ring turns around it while the player waits for data.

## When to use

- The main button of any player you build, in a list row, a card or a toolbar.
- A play button for a single sound effect or a preview, without a full player.
- A button with its own icons or labels: pass `playIcon`, `pauseIcon` or `motion`.

## How it works

Give it a `player` (from `march/av`) and it reads `playing()` and `waiting()` and calls `toggle()`. Without a player, drive it with `playing` and `onToggle`, or `bind:playing`. `variant` and `size` set the look (for example `glass` and `xl`). The accessible name changes between "Play" and "Pause" with the state, and it is a real button, so Space and Enter work. `motion` is the icon change: `"morph"` (the default), `"fade"`, `false` (instant) or your own function; reduced motion swaps the icon at once.

## Props

- `player`: The player to read and drive (march/av). Without it, `playing` / `onToggle` are used.
- `playing`: Playing now (without a player); `bind:playing` writes it back.
- `waiting`: Waiting for data (without a player): shows the ring.
- `onToggle`: Called with the new state after a press (with or without a player).
- `variant`: solid (default), soft, ghost or glass.
- `size`: sm, md (default), lg or xl.
- `shape`: round (default) or square (rounded corners).
- `color`: A theme color token for the fill (default: the accent).
- `playIcon`: Your own play icon (a node); with `pauseIcon` the two cross-fade instead of morphing.
- `pauseIcon`: Your own pause icon (a node).
- `ring`: The waiting ring: true (default), false, or your own node.
- `motion`: The icon change: "morph" (default), "fade", false (instant), or `(svg, playing) => void` (your own). Reduced motion swaps at once.
- `labels`: Own texts: `play` ("Play"), `pause` ("Pause"), `buffering` ("Loading").
- `disabled`: Cannot be pressed.
- `class`: Extra classes on the button.

## Example

```tsx
import { PlayButton } from "march/player";

export const Main = (p: { player: any }) => <PlayButton player={p.player} />;

// without a player: a controlled state
let $on = false;
export const Preview = () => <PlayButton bind:playing={$on} variant="glass" size="xl" />;
```

## Common mistakes

- Giving both a `player` and `playing`: with a player, the player decides.
- Replacing the icons with an image that has its own text: the button already has an accessible name; keep icons decorative.
