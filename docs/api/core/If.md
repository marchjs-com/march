`If` shows its content **only while a condition is true**. When the condition flips, the content is removed from the
page and cleaned up (its effects, listeners and timers stop); when it flips back, the content is created again from
scratch. It is the March way of writing "if" inside JSX.

## When to use

- Show or hide a block depending on state: a dialog body, an error message, a "logged in" menu.
- Use the value that made the condition true, without checking it twice (`{(user) => …}`).
- Pick between **two** outputs: `<If when={…}>…<Else>…</Else></If>`.
- Several alternatives in a row (loading / error / data / empty): `Switch` with `Match` reads better than nested Ifs.
- Hide something but keep its state and DOM alive (a form the user is filling, a video): `If` destroys it. Use CSS
  (`class:hidden={…}`) or the component's own `hidden`/`open` prop instead.
- A list of things: `For`.

## How it works

`If` runs once and returns a **live region**: a function March calls in an effect. Inside, a `computed` reads `when` and
reduces it to a boolean ("truthy or not"). The region re-renders only when that boolean flips, not on every change of
`when`'s value. So `when={$user}` redraws when the user logs in or out, not each time one property of the user changes.

- **Truthy** → children are created (under their own owner, `untrack`ed so reading a signal while building does not
  make the whole branch redraw). If `children` is a function `(value) => content`, it receives the truthy value, so you
  do not repeat `$user!.name` or the null check.
- **Falsy** (`false`, `0`, `""`, `null`, `undefined`, `NaN`) → `else`, or `fallback` if `else` is not given, is created.
  Nothing is drawn when neither exists.
- On every flip the old branch is disposed: DOM removed (leave transitions finish first), effects and `onCleanup` run.

`<Else>…</Else>` written as a child of `<If>` is turned into the `else` prop by the compiler. Written by hand (with `h()`)
use the `else` prop instead.

## Props

- `when` — the condition: a value, a signal or a function. Required.
- `children` — content, or `(value) => content` that receives the truthy value. Evaluated lazily: only when shown.
- `else` — content shown while `when` is falsy.
- `fallback` — same as `else`; used only when `else` is not given.

## Example

```tsx
import { If, Else } from "march";

function Account(props: { user: { name: string; admin: boolean } | null }) {
  let $menuOpen = false;
  return <nav>
    {/* the function child receives the user, never null */}
    <If when={props.user}>
      {(user) => <span>Hello, {user.name}</span>}
      <Else><a href="/login">Sign in</a></Else>
    </If>

    <button on:click={() => { $menuOpen = !$menuOpen; }}>Menu</button>
    {/* only exists while the menu is open; its listeners stop when it closes */}
    <If when={$menuOpen}><ul><li>Profile</li><li>Log out</li></ul></If>
  </nav>;
}
```

## Common mistakes

- Using `If` to hide something that must keep its state: it is destroyed, and recreated empty.
- Writing `{$open && <Panel />}` and expecting the same: it works for simple cases, but `If` also gives you `else`, the
  value form and a cleaner disposal of the branch.
- Putting `0` or `""` in `when` by accident (`when={$items.length}`): zero is falsy, and the else branch shows. That is
  usually what you want for "empty", but `when={$items.length > 0}` says it clearly.
- In plain JS (without the compiler), `when={x()}` reads the signal once, when the line runs. Pass the signal itself
  (`when={x}`) or a function (`when={() => x()}`) so it is read live.
