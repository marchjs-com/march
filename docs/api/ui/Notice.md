`Notice` is another name for `Alert`: the same function, exported a second time (`Notice === Alert`). It
exists because some teams call a persistent page message a "notice" and look for that word first; there is no
difference in props, markup, classes or behaviour. Everything on the Alert page applies: five tones (`info`,
`success`, `warn`, `danger`, `neutral`), an optional bold `title`, the tone's icon, an `action` beside or below the
text and an optional × button (`dismissable`) that removes the message and calls `onDismiss`.

## When to use

Use whichever name reads better in your code, and keep to one name inside a project so searches find every message.
Documentation, examples and the component gallery use `Alert`. `Notice` renders `<div class="m-alert">`, so styles
and tests that look for `.m-alert` match both.

## How it works

Because it is the same function, an extension registered for `Alert` (`extend(Alert, …)`, `intercept(Alert, …)`) also
applies where you wrote `<Notice>`, and `m:parts={{ Alert: { … } }}` reaches it too. The role still follows the tone:
`role="alert"` for `danger` and `warn`, `role="status"` otherwise.

## Example

```tsx
import { Notice } from "march/ui";

function ReadOnlyBanner(props: { owner: string }) {
  // exactly the same as <Alert tone="neutral" …>
  return <Notice tone="neutral" title="Read-only">
    This project belongs to {props.owner}. Ask them for edit access.
  </Notice>;
}
```

## Common mistakes

- Looking for Notice-specific props or styles: there are none. Read the Alert page.
- Mixing `Alert` and `Notice` in one codebase: it works, but people then search for two names.
