`configureDirty` changes how the unsaved-changes manager warns people before they lose work. The manager
(`dirtyState()`) keeps a list of the parts of your app that hold unsaved changes: a form, a draft, a document. While
that list is not empty it can ask the browser to warn before the tab is closed or reloaded, and it can ask a question
before the router leaves the page. This function turns those two guards on or off and lets you replace the question.

## When to use

- You want a custom "leave without saving?" dialog instead of the built-in confirm dialog.
- A part of your app already handles leaving (for example an editor with autosave) and you want to switch one guard
  off: `warnOnUnload: false` or `guardRoutes: false`.
- If the defaults suit you (both guards on, built-in dialog) you never call it; just `track()` or `mark()` entries.

## How it works

`configureDirty(config)` merges the options and disposes the live manager, so its `beforeunload` listener and its
router guard are removed. The next `dirtyState()` call creates a new instance with the new options. The entries that
were tracked in the old instance are gone, so configure at start-up, before any form registers itself.

## Parameters

- `config.warnOnUnload` — `true` (default): while something is dirty, closing or reloading the tab makes the browser
  show its own "Leave site?" prompt. The browser decides the wording; it cannot be changed.
- `config.guardRoutes` — `true` (default): while something is dirty, a router navigation first calls `confirmLeave()`
  and stays on the page if the answer is no.
- `config.confirm` — `(items: DirtyEntry[]) => boolean | Promise<boolean>` or `null` (default). Receives the dirty
  entries (`id`, `label`, `dirty`, optional `save`) and answers `true` to leave. With `null` the manager shows March's
  confirm dialog ("Leave without saving?") listing the labels.

## Returns

Nothing (`void`).

## Example

```ts
import { configureDirty, dirtyState } from "march/managers";
import { confirm } from "march/ui";

// Ask with our own wording
configureDirty({
  confirm: (items) =>
    confirm({ title: "Discard changes?", message: items.map((i) => i.label).join(", "), danger: true }),
});

// Elsewhere: a component reports its state
dirtyState().track("profile", () => form.dirty(), "Profile form");
```

## Common mistakes

- Configuring after forms called `track()`: the reconfigure drops those entries.
- Returning `undefined` from `confirm`: only `true` lets the person leave.
- Expecting to change the browser's `beforeunload` text. Browsers ignore custom messages; only `confirm` (route
  changes) can show your own wording.
