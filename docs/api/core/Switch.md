`Switch` shows **exactly one** of several alternatives: the first `<Match>` whose `when` is truthy, or the `fallback` if
none is. It is the March form of `if / else if / else if / else`, for screens that are in one of several states (loading,
error, empty, data) or tabs where one of many panels is visible.

## When to use

- Three or more mutually exclusive branches: status `"idle" | "loading" | "error" | "ready"`, the current tab, the kind of
  a record.
- Conditions are different expressions (`$error`, `!$items.length`, …) and the first true one should win.
- One condition with an "else": use `<If when={…}>…<Else>…</Else></If>`.
- Choosing a *component* by name from a map: `<Dynamic component={…}>`.
- Several things visible at once: separate `<If>`s.

## How it works

`Switch` collects its `<Match>` children (anything else inside is ignored), and walks them **in order** inside a
`computed`, evaluating each `when` until one is truthy. It tracks only the *index* of the winner: the branch is rebuilt
only when a different `<Match>` wins, not when the winner's own value changes. When the winner changes, the old branch
is disposed (its listeners, effects and children are cleaned up) and the new branch is created; when none wins, the
`fallback` is shown.

- The children of a `<Match>` are lazy: they are created only when that Match wins, so a losing branch does nothing, and
  a branch is created fresh each time it becomes the winner (no state kept).
- `when` may be a plain value, a signal or a function returning the value. Signals read inside a branch keep its
  content live; the branch itself is only rebuilt when a different Match wins.
- Only the active branch exists in the DOM.

## Props

- `fallback`: content (a node, text or a function returning one) shown when no `<Match>` is truthy. Optional; nothing is
  drawn without it.
- `children`: the `<Match when>…</Match>` branches, in priority order.
- `<Match when>`: the condition (a value, a signal or a function). `children` is the content of that branch.

## Example

```tsx
import { Switch, Match, For } from "march";
import { Spinner } from "march/ui";

function Inbox() {
  let $status: "loading" | "error" | "ready" = "loading";
  let $mails: { id: number; subject: string }[] = [];
  return <Switch fallback={<p>Nothing selected.</p>}>
    <Match when={$status === "loading"}><Spinner /></Match>
    <Match when={$status === "error"}><p role="alert">Could not load mail.</p></Match>
    <Match when={$mails.length > 0}>
      <ul><For each={$mails} key="id">{(m) => <li>{m().subject}</li>}</For></ul>
    </Match>
  </Switch>;
}
```

## Common mistakes

- Relying on a Match's value changing to refresh its content: only a change of the *winning index* rebuilds. Read the
  signal inside the content.
- Putting a plain element (not a `<Match>`) directly inside `Switch`: it is ignored.
- Ordering: put the more specific condition first; the first truthy one wins even if later ones are true too.
- Keeping state in a branch and expecting it to survive switching away and back: the branch is disposed and rebuilt.
