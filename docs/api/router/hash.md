`hash()` returns the `#part` of the current address, including the `#` (`"#pricing"`), or an empty string when there is
none. It is reactive. It is for in-page anchors, not for the route itself.

## When to use

- Highlighting the table-of-contents entry for the section in the address, opening an accordion panel named in the URL,
  or scrolling to an element: **hash()**.
- The route path: `path()`. Params: `params()`. Query values: `query()`.

## How it works

It reads a signal that is updated together with `path()` and `query()` in one batch whenever a navigation begins. In
**history mode** it is the real fragment of the address. In **hash mode** (and with `memoryHistory`, or the file://
fallback) the fragment holds the route itself (`#/users/42`), so the router uses it for routing and `hash()` stays `""`:
in those modes you cannot have a second in-page anchor in the same address. A `<Link href="/docs#install">` or
`navigate("/docs#install")` sets it; the router does not scroll to the element for you, so read it and call
`scrollIntoView` yourself when you need that.

## Example

```tsx
import { hash } from "march/router";

function Toc(props: { sections: { id: string; title: string }[] }) {
  return <ul>
    <For each={props.sections}>{(s) =>
      // aria-current follows the address: /docs#install marks "install"
      <li><a href={`#${s().id}`} aria-current={() => (hash() === `#${s().id}` ? "location" : null)}>{s().title}</a></li>}
    </For>
  </ul>;
}
```

## Common mistakes

- Comparing with `"install"`: the value starts with `#`.
- Using it in hash mode to read an anchor: there it is empty because the route lives in the fragment.
