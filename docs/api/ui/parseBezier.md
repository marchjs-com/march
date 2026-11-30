`parseBezier(v)` reads an easing written as text and returns its four cubic-bezier numbers `[x1, y1, x2, y2]`, or
`null` when the easing is not a cubic-bezier curve. It is the reading half of the pair used by **EasingCurveEditor**
(`bezierCss` writes). Use it to load a saved curve into numbers, to compare two easings, or to check whether a user's
value can be edited as a curve at all.

## Parameters

- `v` — the easing as a string. Accepted forms:
  - `cubic-bezier(a, b, c, d)` with plain decimal numbers (leading zero optional, negatives allowed, spaces free).
  - A name from `EASING_PRESETS` (`"linear"`, `"ease"`, `"in"`, `"out"`, `"in-out"`, `"expo"`, `"easeOutQuart"`,
    `"back"`).
  - Any other easing name the motion engine knows whose CSS form is a cubic-bezier: the built-in `"ease-in"`,
    `"ease-out"`, `"ease-in-out"`, older aliases such as `"easeOutCubic"`, token forms `"--m-ease-out"` /
    `"var(--m-ease-out)"`, and curves you registered with `defineEasing` (including those from an EasingCurveEditor
    with `name`).

## Returns

A new `Bezier` array `[x1, y1, x2, y2]`. x1 and x2 are clamped to 0–1 (CSS does not allow time outside that range);
y1 and y2 are returned as written, so overshoot such as `1.56` is kept. The result is a fresh copy, safe to change.
`null` for forms that are not cubic-bezier: `steps(4)`, `spring(…)`, `bounce(…)`, `linear(…)` point lists, and any
non-matching text.

## Example

```ts
import { parseBezier, bezierCss } from "march/ui";

parseBezier("cubic-bezier(0.34, 1.56, 0.64, 1)"); // [0.34, 1.56, 0.64, 1]
parseBezier("expo");                               // [0.16, 1, 0.3, 1]
parseBezier("cubic-bezier(1.5, 0, -1, 1)");        // [1, 0, 0, 1]   x clamped
parseBezier("steps(4)");                           // null

// normalise any stored easing before saving it, keeping what cannot be edited as is
function normalise(easing: string): string {
  const b = parseBezier(easing);
  return b ? bezierCss(b) : easing;
}
```

## Common mistakes

- Trusting `null` to catch typos in names: an easing name the engine does not know currently resolves to the engine's
  fallback curve (`"out"`), so `parseBezier("fooo")` returns `[0.33, 1, 0.68, 1]` rather than `null`. Check names
  against your own list (or `EASING_PRESETS`) when that matters.
- Passing unchecked user input: the pattern accepts any run of digits and dots, so a malformed number such as `1.2.3`
  is not rejected but comes back as `NaN` in the array. Validate free text first (`Number.isFinite` on each value).
- Expecting y to be clamped: overshoot is legal in CSS and kept; the editor itself limits y to −0.6–1.6 only when the
  person edits.
