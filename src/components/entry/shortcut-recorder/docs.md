# ShortcutRecorder

A field that records a key combination, for a "Keyboard shortcuts" settings page or a command's own shortcut. Focus
it (or press Enter on it, or click it) and press the keys: the held modifiers show while you press, and the
combination becomes key caps — ⌘⌥⇧ on a Mac, Ctrl+Alt+Shift elsewhere. The value is the normalized string the
hotkey and command managers use (`normalizeShortcut`: "ctrl+shift+k"), so it can go straight into
`hotkeys.bind(value, …)` or a command's `shortcut`. A combination that a registered hotkey or command already uses is
reported under the field.

```tsx
import { ShortcutRecorder } from "march/entry";
import { command } from "march/managers/command";

command({ id: "doc.save", title: "Save", shortcut: "ctrl+s", run: save });
let $keys = "ctrl+shift+f"
<ShortcutRecorder bind:value={$keys} commandId="doc.find" labels={{ label: "Find in files" }} />
<ShortcutRecorder bind:value={$palette} conflicts="block" taken={[{ keys: "ctrl+p", label: "Print" }]} portable />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` / `bind:value` | `string` | `""` | the normalized combination ("ctrl+shift+k"), `""` when cleared |
| `requireModifier` | `boolean` | `true` | a letter, digit or Space needs Ctrl, Alt or ⌘ (F1–F24, Home… are fine alone) |
| `conflicts` | `warn` · `block` · `ignore` | `warn` | a taken combination is saved with a warning, refused, or not checked |
| `taken` | `(string \| { keys, label })[]` | | more taken shortcuts besides the registered ones |
| `registered` | `boolean` | `true` | check march/managers/hotkey bindings and march/managers/command shortcuts |
| `commandId` | `string` | | the command this shortcut is for: its own shortcut is no conflict |
| `portable` | `boolean` | `false` | write the primary modifier as `mod` (Ctrl / ⌘): one value for every platform |
| `onConflict` | `(keys, by) => void` | | a recorded combination is taken |
| `recordOnFocus` | `boolean` | `true` | false: Enter, Space or a click starts recording |
| `renderKey` | `(text) => node` | Kbd | draw one key cap yourself |
| `clearIcon` | icon · `false` | × | the clear button (false hides it; Backspace still clears) |
| `labels` | `{ label, empty, recording, help, clear, needsModifier, conflict(by, keys), recorded(keys), cleared }` | translated | every text |
| `motion` | `pop` · `none` · `false` · `(el) => playback` | `pop` | how the recorded caps appear |
| `disabled`, `readonly`, `onChange`, `onFocus`, `onBlur`, `class` | | | |

## Accessibility

The field is a focusable `textbox` named "Shortcut" (`labels.label`) and described by the hint line under it, which
says what to do while recording ("Escape cancels · Backspace clears"), why a key was refused, or which command already
uses the combination. While recording every key is taken by the field (the page's own shortcuts do not run); Tab
still leaves it. A polite live region says the result ("Shortcut set to Ctrl+Shift+K", "Shortcut cleared"). A refused
key makes the field `aria-invalid`. The clear button is an IconButton named "Clear shortcut". With reduced motion or
`motion={false}` the caps appear without the pop.

## Composed of

Kbd (the key caps), IconButton (clear), LiveStatus (what was recorded). Conflicts come from
march/managers/hotkey and march/managers/command.
