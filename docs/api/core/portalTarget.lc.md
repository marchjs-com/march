`portalTarget(name)` returns the element that the `<PortalTarget name>` with that name drew, or `null` while there is
none. Because it reads a signal, it is **reactive**: inside a binding, `computed` or `effect` it re-runs when the target
appears, changes or goes away. It is the function twin of the `PortalTarget` component (the component draws the
place, this function looks it up).

## When to use

- You need the real DOM element of a named place: to measure it, attach a third-party widget, or check whether the shell
  has rendered it yet.
- Deciding in code whether to render something depending on whether a target exists.
- To put content into a target use `<Portal to="name">`; you almost never need the element yourself.

## How it works

Targets are kept in a table of signals, one per name, created on first use. `portalTarget(name)` just reads the signal for
`name` and returns its value: the latest mounted element with that name, or `null`. Calling it for a name nobody used
yet creates an empty entry, so a later `PortalTarget` lights it up and the readers re-run. If two targets share a name,
the latest one wins; when it is disposed the previous one returns if it is still connected to the document.

## Parameters

- `name` (`string`): the target's name, as in `<PortalTarget name="…">`.

## Returns

`Element | null`.

## Example

```tsx
import { portalTarget, effect } from "march";

// runs again whenever a target called "inspector" appears or disappears
effect(() => {
  const el = portalTarget("inspector");
  if (el) console.log("inspector is mounted, width", el.getBoundingClientRect().width);
  else console.log("no inspector yet");
});
```

## Common mistakes

- Calling it once at the top of a component and keeping the result: the shell may not have rendered yet, so you get
  `null` forever. Read it inside an `effect` or binding.
- Writing into the element by hand: the Portals manage its children; use `<Portal to>`.
- Confusing it with the component: `portalTarget` (lower case) looks up; `PortalTarget` draws.
