`closeModal()` closes the modal route: the page that was opened with `navigate(to, { modal: true })` or `<Link modal>`
and is shown over the current page in `<Outlet name="modal" />`.

## When to use

Inside the modal page (or the dialog wrapper around it) for a Close / Done button, or when something finishes (a
photo is deleted) and the overlay should go away. The modal outlet's own `close` function, passed to the page and to
the `children` wrapper of `<Outlet name="modal">`, does the same thing; use that when you have it. To close a named
outlet (not the modal one) use `openOutlet(name, null)`.

## How it works

A modal route is a normal history entry that remembers which page it was opened over (`mModal` and `mBg` in the history
state). `closeModal()` reads that state:

- the modal was pushed (the usual case): it calls `back()`, so the address returns to the page behind, scroll and all;
- the modal's address was entered directly or reloaded: there is nothing to go back to in the app, so it navigates
  (replacing the entry) to the page that was behind it;
- the current entry is not a modal: nothing happens.

## Example

```tsx
import { closeModal } from "march/router";
import { Button } from "march/ui";

// a page shown as a modal when opened with <Link modal> or navigate(path, { modal: true })
export default function Photo(props: { params: { id: string } }) {
  return <section>
    <img src={`/photos/${props.params.id}.jpg`} alt="" />
    <Button on:click={closeModal}>Done</Button>
  </section>;
}
```

## Common mistakes

- Calling it on a page that is not a modal: it does nothing.
- Using `navigate("/")` to close a modal: that adds a history entry, so Back reopens the modal. Use `closeModal()`.
