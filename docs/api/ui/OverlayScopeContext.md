`OverlayScopeContext` is the March context through which an **OverlayScope** tells the components inside it where it
is. Its value is the scope's box element, or `null` outside any scope. Every OverlayScope provides it, so a component
drawn inside a preview, a device frame or a demo can read the box it lives in with `useContext(OverlayScopeContext)`.

## When to use

- Usually never directly: `openDialog`, `openDrawer`, `<Portal layer>` and **overlayScopeFor()** already read it, so
  overlays land in the right box by themselves.
- Read it in your own component when you need the scope later, outside the component's run (in a timer, after a
  request), to pass it as a layer's `target`, or to measure the box (`getBoundingClientRect()`) and place something
  you draw yourself.
- Do not `provide` it yourself to fake a scope: the CSS that makes the box contain fixed layers comes from the
  OverlayScope component. Render an OverlayScope instead.

## How it works

It is created with `context<HTMLElement | null>(null)`. Contexts in March follow the owner tree: `useContext` must run
while a component is being set up (or inside code run with that owner), and it returns the value provided by the
nearest OverlayScope above. Nested scopes work: the innermost one wins. The value never changes for a given component,
so it is a plain read, not a signal.

## Example

```tsx
import { OverlayScopeContext, openDialog, Button } from "march/ui";
import { useContext } from "march";

function SaveLater(props: { save: () => Promise<void> }) {
  // read while the component is set up; the callback below runs much later, outside any component
  const scope = useContext(OverlayScopeContext);
  const run = async () => {
    await props.save();
    void openDialog(() => <p>Saved.</p>, { title: "Done", target: scope ?? "page" });
  };
  return <Button on:click={run}>Save</Button>;
}
```

## Common mistakes

- Calling `useContext(OverlayScopeContext)` inside an event handler or after an `await`: the owner is gone by then and
  you get `null`. Read it at the top of the component and keep the value.
- Treating `null` as an error: it simply means "the page"; pass `"page"` or nothing as the target.
