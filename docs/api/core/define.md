`define` registers a March component as a **custom element** (a Web Component), so it can be used as a plain HTML tag:
`<m-counter start="5">` in a server-rendered page, a CMS template, a Markdown file or an app built with another
framework. It is the bridge for the places where you cannot write March JSX but can write HTML.

## When to use

- You want to drop a March widget into a page that is not a March app (a blog, a WordPress theme, a legacy site).
- You want to hand a component to a team that uses another framework, as a tag they can use with attributes.
- Inside a March app, do **not** use it: call the component directly (`<Counter start={5} />`). Props there can be any
  value and signal; custom-element attributes are only strings.

## How it works

`define(tag, Component, options)` calls `customElements.define(tag, …)` once and returns the element class.

- **Name check.** The tag must be a valid custom element name: lower-case, starting with a letter and containing a hyphen
  (`m-counter`, `acme-card`). Anything else throws. If the tag is already defined, the existing class is returned and
  nothing is replaced, so calling `define` twice (hot reload, two bundles) is safe.
- **Mounting.** When the element is attached to the document (`connectedCallback`) March renders the component into it,
  in its own ownership root. When it is removed (`disconnectedCallback`) the root is disposed: effects, listeners and
  `onCleanup` callbacks of the component run. Moving the element away and back mounts a fresh instance.
- **Props are attributes.** Every name in `options.props` becomes an observed attribute. The component receives it as a
  live prop: reading `props.start` inside JSX or an effect stays reactive, and `el.setAttribute("start", "9")` updates
  only the bindings that read it. The value is a `string`, or `null` when the attribute is absent; convert it yourself
  (`Number(props.start ?? 0)`).
- **`host`.** The component also gets `props.host`, the custom element itself. Use it to dispatch events
  (`props.host.dispatchEvent(new CustomEvent("change", { detail }))`) so outside code can listen.
- **Light or shadow DOM.** By default the component renders into the element itself (light DOM), so page CSS and March
  theme variables apply. With `{ shadow: true }` an open shadow root is attached and the component renders inside it;
  page CSS no longer reaches it, and the component must bring its own styles.

## Parameters

- `tag` — the custom element name (`string`), see the name rule above.
- `Comp` — a March component. Its props are `DefineProps<K>`: each name in `props` as `string | null`, plus `host`.
- `options.props` — the attribute names to observe (default: none). Attributes not listed are ignored by the component.
- `options.shadow` — `true` for an open shadow root (default `false`).

## Returns

The custom element constructor (the existing one when the tag was already defined).

## Example

```tsx
import { define } from "march";

function Counter(props: { start: string | null; host: HTMLElement }) {
  let $n = Number(props.start ?? 0);
  const bump = () => {
    $n += 1;
    // tell the page: <m-counter> fires "count" on itself
    props.host.dispatchEvent(new CustomEvent("count", { detail: $n }));
  };
  return <button on:click={bump}>Clicked {$n} times</button>;
}

// <m-counter start="5"></m-counter> now works anywhere in the page
define("m-counter", Counter, { props: ["start"] });
```

## Common mistakes

- Expecting numbers or booleans: attributes are strings. `props.start` is `"5"`, not `5`.
- Expecting `$n` to follow later changes of the attribute: `Number(props.start ?? 0)` above runs once. Derive from the
  prop where you use it (`{Number(props.start ?? 0) + $clicks}`) or read it in an effect when it must follow.
- Forgetting `props: ["start"]`: an attribute you do not list is never observed and never reaches the component.
- Using `shadow: true` and wondering why theme CSS is missing: the shadow root isolates it.
