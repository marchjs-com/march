`toast(message, options)` shows a short message in a corner of the screen that does not interrupt the person: "Saved",
"Link copied", "Upload failed". It disappears by itself after a few seconds, can carry one action button (Undo,
Retry, View), and is read aloud by screen readers. You call it from anywhere, a click handler, an async function or a
store, without placing a component first: the first toast mounts a toast stack automatically when the app has none.

## When to use

- Feedback about something that already happened and needs no answer: **toast()**.
- An action that can be reversed: do it at once and offer `action: { label: "Undo", run }` in the toast instead of
  asking **confirm()** first.
- A problem the person must act on, or a message that should stay on the page (a form error, an expired plan):
  an **Alert** in the page, not a toast.
- A question that blocks the flow: **confirm()** or a **Dialog**.

## How it works

The toasts live in one module-level reactive list. `toast()` adds an item (keeping the newest five), starts its timer
and returns a numeric id. Each `<ToastHost>` renders that list with a keyed `<For>`, so every toast appears in every
host that is shown; a host you place yourself takes over from the automatic one, which then draws nothing. A toast is a
raised `Alert`: the kind's icon and colour, your message, the optional action button and a × button.

Timers pause while the pointer is over the stack or focus is inside it, so a person who is reading or tabbing to the
action does not lose the toast (WCAG 2.2.1), and resume with the time that was left. Pressing the action removes the
toast first and then runs `run()`; if it throws or rejects, a `danger` toast shows the error's message, or
`action.error`, or "Something went wrong.".

## Parameters

- `message` — a string, a node, or an accessor (the text then stays live).
- `options`:
  - `kind` — `"info"` (default), `"success"`, `"warn"`, `"danger"`: icon and colour. A danger toast is also
    announced at once (`role="alert"`).
  - `action` — `{ label, run, error? }`: one button in the toast.
  - `timeout` — milliseconds before it goes; `0` keeps it until dismissed. Default 4000; 8000 with an action or for
    `danger`, so there is time to react.
  - `icon` — the kind's icon (default), your own (an icon object, a short string such as an emoji, a node), or
    `false` for none. `color` — a theme colour token for the icon instead of the kind's colour.
  - `closable` — the × button (default `true`). Without it, give a timeout or an action, or dismiss it yourself.
    `closeLabel` — its accessible name (default "Dismiss").
  - `motion` — entrance: `"spring"` (default), `"fade"`, `"none"`. `class` — extra class on the toast.

## Returns

The toast's id (`number`). The function also has members:

- `toast.dismiss(id)` — removes one toast (for example a "Uploading…" toast when the upload ends).
- `toast.clear()` — removes every toast.
- `toast.list()` — the current toasts, reactive (reading it in JSX or an effect tracks it).

## Example

```tsx
import { toast, Button } from "march/ui";

function ArchiveButton(props: { archive: () => Promise<void>; restore: () => Promise<void> }) {
  const onArchive = async () => {
    // a toast with no timeout while the request runs
    const busy = toast("Archiving…", { timeout: 0, closable: false });
    try {
      await props.archive();
      toast("Conversation archived", {
        kind: "success",
        // if restore() fails, a danger toast shows its error message
        action: { label: "Undo", run: props.restore },
      });
    } catch (e) {
      toast("Could not archive the conversation", { kind: "danger" });
    } finally {
      toast.dismiss(busy);
    }
  };
  return <Button on:click={onArchive}>Archive</Button>;
}
```

## Accessibility and keyboard

The stack is one polite live region, so each new toast is read once; danger toasts are `role="alert"` and interrupt.
The toast never takes focus. Its action and × buttons are reachable with Tab, and the timers wait while focus is there.

## Common mistakes

- Putting the only copy of important information in a toast: it disappears. Keep errors that need action in the page.
- `timeout: 0` together with `closable: false` and no action: the toast can only be removed by `toast.dismiss(id)`.
- Showing a toast for every keystroke or list item: at most five stay, and the older ones are pushed out.
