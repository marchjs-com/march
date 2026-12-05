# UnsavedChangesBar

The sticky bar of an edit screen: "You have 3 unsaved changes", Discard and Save. It slides up with the first change
and away when nothing is left unsaved. Save runs your hook: while its promise runs the button is busy, a failure shows
its reason in the bar (Save tries again), and "All changes saved" stays a moment after it succeeds.

While something is unsaved the bar is registered with the dirty-state manager (`march/managers/dirty`): closing or
reloading the tab asks first, and so does leaving the page in the router (one question for every dirty part of the
app; `dirtyState().saveAll()` runs this bar's save too). When someone answers "Stay", the bar shakes (or pulses) so
they see where to save. Ctrl + S (⌘ + S on macOS) saves, also while typing in a field (`march/managers/hotkey`).

```tsx
import { UnsavedChangesBar, diffSettings } from "march/settings";

let $saved = await api.settings()
let $draft = { ...$saved }
const $changes = diffSettings($saved, $draft)
<UnsavedChangesBar count={$changes.length} name="Profile"
  onSave={async () => { await api.saveSettings($draft); $saved = { ...$draft } }}
  onDiscard={() => $draft = { ...$saved }} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `count` | `number` / accessor | | unsaved changes; the bar shows while it is above 0 |
| `onSave` | `() => unknown` / `Promise` | | Save button and Ctrl / ⌘ + S: busy while it runs, its error in the bar |
| `onDiscard` | `() => void` | | Discard button: put the saved values back |
| `onError` | `(error) => void` | | a failed save |
| `placement` | `floating` · `inline` | `floating` | pinned to the bottom of its scroll area, or a strip in the flow |
| `hotkey` | combo · `false` | `mod+s` | the save shortcut |
| `dirty` | `DirtyState` · `false` | `dirtyState()` | the leave warning's registry; `false`: none |
| `id` | string | generated | the dirty-state id |
| `name` | string | "Unsaved changes" | the name the leave question lists ("Profile") |
| `savedFor` | ms | `1600` | how long "All changes saved" stays (0: not shown) |
| `labels` | `{ message(n), save, discard, saving, saved, error(reason), bar }` | translated | every text |
| `saveIcon` | icon · `false` | disk | the Save button's icon |
| `icon` | icon | | an icon before the message |
| `extra` | node | | content between the message and the buttons |
| `motion` | `slide` · `fade` · `none` · `false` · `(el, shown) => playback` | `slide` | how it comes and goes |
| `attention` | `shake` · `pulse` · `none` · `false` · `(el) => playback` | `shake` | when a leave was refused |
| `class` | | | |

## Accessibility

The bar is a `section` named "Unsaved changes" (`labels.bar`). Its message is a polite live region, so "You have 3
unsaved changes", "Saving…" and "All changes saved" are read as they change; a failed save is an `alert`. The Save
button carries `aria-keyshortcuts` and its tip says the shortcut ("Save (Ctrl+S)"). While nothing is unsaved the bar is
`hidden` (out of the tab order). With reduced motion or `motion={false}` it appears without movement; a refused leave
then still outlines the bar for a moment (a cue without motion).

## Composed of

Button (Discard, Save with its busy spinner); the dirty-state and hotkey managers.
