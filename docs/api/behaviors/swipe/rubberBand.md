`rubberBand(over, k?)` gives the feeling of pulling against a rubber band: the more you pull past a limit, the less the thing
moves. Pass how far the pointer went beyond the edge; you get how far the element should travel, which grows slower and slower.
It is a pure function of numbers.

## When to use

- A sheet pulled past its top, a list pulled past its first row (pull to refresh), a carousel dragged past its last page:
  **rubberBand**, so the movement resists instead of stopping dead or leaving the screen.
- Not for a limit that should hold hard: clamp with `clamp(v, lo, hi)` instead.

## Parameters and returns

- `over`: how many px past the limit the pointer is. Zero or less gives `0`.
- `k` (default 4): the stiffness factor. The result is `k · √over` px, so the default pulls 4 px for 1 px, 20 px for 25 px, and
  40 px for 100 px; a smaller `k` is stiffer, a larger one looser.

It returns the travel in px and never goes negative: apply the sign yourself for a pull in the other direction. The square
root has no maximum, but it grows slowly (400 px of pull give 80 px of travel with the default), so the element rarely
leaves view.

## Example

```ts
import { rubberBand } from "march/behaviors/swipe";

rubberBand(0);       // 0
rubberBand(25);      // 20
rubberBand(100);     // 40
rubberBand(100, 2);  // 20: stiffer

// a sheet whose top edge is at y = 0; the pointer moved to target
function offset(target: number): number {
  if (target >= 0) return target;     // inside the limit: follows the pointer
  return -rubberBand(-target);        // past the top: resists, still upward
}
```

## Common mistakes

- Passing the total pointer position instead of the distance past the limit.
- Forgetting the sign: the result is always positive, so negate it for the upper or left edge.
