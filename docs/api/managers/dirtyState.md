`dirtyState()` returns the unsaved-changes manager. It keeps a list of the parts of the app that hold edits the user has
not saved (a profile form, a draft note, an open document) and protects them: when the user closes or reloads the tab,
the browser shows its "Leave site?" warning, and when they navigate to another page inside the app, March asks once for
all of them together. It also lets you save everything that is dirty in one call.

## When to use

- Forms, editors and drafts where losing input would hurt: **dirtyState().track(...)** from the component.
- Work that is "unsaved" only by your own definition (an upload in progress): `mark` and `clean` by hand.
- Per-form change detection ("enable Save only if something changed"): compare the values in the form itself; use
  dirtyState when the question is about leaving the app, across forms.
- Undo history: you can track `() => !undoStack().atSaved()` so the document is dirty exactly when it differs from the
  saved state.

## How it works

The manager holds a list of entries `{ id, label, dirty, save? }`. An entry counts only while its `dirty()` returns true;
`list` is a computed value of those entries, so `any()`, `is(id)` and `list()` are reactive and can drive a badge or a
"Save all" button.

- `track(id, dirty, label?, save?)` registers a reactive source: `dirty` is wrapped in a computed, so it re-evaluates
  when the signals inside it change. It returns `off`, and it is also removed when the current owner (the component)
  is cleaned up. Registering the same `id` again replaces the older entry. `label` defaults to the id.
- `mark(id, label?, save?)` makes an entry that is dirty until you call `clean(id)`. `clean` only removes entries made by
  `mark`; a tracked entry turns clean by itself when its source says so.
- `confirmLeave()` resolves `true` at once when nothing is dirty. Otherwise it asks: your `confirm(items)` from the
  config, or by default a danger dialog "Leave without saving?" with the labels, buttons "Leave" and "Stay".
- With `guardRoutes` (default) the router calls `confirmLeave()` before every navigation, so users get one question.
  With `warnOnUnload` (default) closing or reloading the tab triggers the browser's own warning; browsers do not allow
  custom text there.
- `saveAll()` runs the `save()` of every dirty entry that has one, one after another, and resolves with how many ran. A
  manually marked entry is cleaned after its save. If one `save` throws, `saveAll` rejects and later entries are not run.
- Changes are reported as `dirty:change` events (`{ dirty, ids }`), and `dirty:leave`, `dirty:stay`,
  `dirty:unload-warning`, `dirty:save-all`.

## Methods

- `track(id, dirty, label?, save?)` → `off`. `mark(id, label?, save?)`. `clean(id)`.
- `any()` — something is dirty. `is(id)` — that entry is dirty. `list()` — the dirty entries (reactive).
- `confirmLeave()` → `Promise<boolean>`. `saveAll()` → `Promise<number>`.

## Example

```tsx
import { dirtyState } from "march/managers";

function ProfileForm(props: { user: { name: string }; save: (name: string) => Promise<void> }) {
  let $name = props.user.name;
  const dirty = dirtyState();

  // dirty while the field differs from the saved name; removed when the form unmounts
  dirty.track("profile", () => $name !== props.user.name, "Profile form", () => props.save($name));

  return <form on:submit={(e) => { e.preventDefault(); props.save($name); }}>
    <input bind:value={$name} />
    <button type="submit" disabled={!dirty.is("profile")}>Save</button>
  </form>;
}

// a toolbar elsewhere: <button on:click={() => dirtyState().saveAll()}>Save all</button>
```

## Common mistakes

- Passing a boolean to `track` instead of a function: pass `() => …` so the entry follows the signals.
- Using `clean(id)` for a tracked entry: it does nothing. Fix the source (save the data) instead.
- Calling `configureDirty` after tracking: the instance is rebuilt and the entries are lost.
- Expecting custom text in the tab-close warning: browsers show only their own message.
