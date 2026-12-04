# PromptEditor

A prompt template editor. A system and a user section where `{{variable}}` placeholders turn into chips while they are
typed; a variables panel made from the template (a field per variable, typed by its default: text, number, yes / no;
`{{name:default}}` gives one inline); saved templates (pick, save, rename — the app keeps them); characters and an
estimate of tokens; and a side-by-side run: one output column per variant the app chooses (settings, models), each
streamed through the app's `run` hook, with Stop, Copy and an optional word diff against the first column. No model
and no network of its own.

```tsx
<PromptEditor bind:system={$system} bind:user={$user} bind:vars={$vars}
  variables={{ tone: { default: "warm", hint: "warm, formal or playful" }, words: { default: 120 }, emoji: { default: false } }}
  run={async function* ({ prompt, variant, signal }) { yield* myModel(prompt, { temperature: variant.temperature, signal }); }}
  variants={[{ id: "a", label: "Precise", temperature: 0.2 }, { id: "b", label: "Creative", temperature: 0.9 }]} diff />

<PromptEditor templates={$templates} bind:active={$active} onSave={(tpl) => saveTemplate(tpl)} onRename={(tpl, name) => rename(tpl.id, name)} />
```

Ctrl+Enter (⌘+Enter) runs from either section, Escape stops a run. The chips are drawn by a mirror behind a transparent
Textarea: the field stays the browser's own (typing, IME, spelling, undo, screen readers), and a chip's colour never
changes the text's metrics, so the caret stays where it is.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `user` / `setUser` | string | `""` | the user section (`bind:user`) |
| `system` / `setSystem` | string | `""` | the system section (`bind:system`) |
| `systemSection` | boolean | `true` | show the system section |
| `vars` / `setVars` | `Record<string, string \| number \| boolean>` | `{}` | the variables' values (`bind:vars`) |
| `variables` | `Record<name, { default, label, hint, multiline }>` / accessor | — | per variable; the default sets the field's type |
| `templates` | `{ id, name, system, user, vars }[]` / accessor | — | saved templates; none: no template bar |
| `active` / `setActive` | template id | `null` | the template being edited (`bind:active`) |
| `onPick` | `(template) => void` | — | a template was picked (its sections and values are loaded) |
| `onSave` | `(template) => void` | — | Save: the sections and values, with the active id (none: a new one) |
| `onRename` | `(template, name) => void` | — | shows Rename; Enter saves, Escape cancels |
| `run` | `({ prompt, system, user, vars, variant, signal }) => AsyncIterable<string> \| Promise<string>` | — | none: no run part |
| `variants` | `{ id, label, hint, …settings }[]` / accessor | one "Output" | the output columns (up to 4 side by side) |
| `diff` | boolean | `false` | mark the words that differ from the first column (a toggle with 2+ columns) |
| `countTokens` | `(text) => number` / `false` | characters ÷ 4 | the token estimate; `false` hides the count |
| `onRunEnd` | `(outputs) => void` | — | every column's text by variant id |
| `rows` | number | `4` | rows of each section |
| `mono` | boolean | `false` | monospace sections |
| `labels` | `{ system, user, variables, noVariables, templates, save, rename, run, stop, copy, diff, output, waiting, stopped, failed, done, systemPlaceholder, userPlaceholder, count(chars, tokens) }` | translated | every text |
| `motion` | `pop` `false` / `(el, "chip" \| "variable" \| "column") => …` | `pop` | |
| `readonly` | boolean | — | the sections cannot be edited (Run still works) |
| `class` | class | — | |

Also exported: `promptVariables(...texts)`, `fillPrompt(text, vars, defaults)`, `wordDiff(a, b)`.

## Accessibility

Each section is a labelled Textarea (the label is its heading); the mirror with the chips is `aria-hidden`. The
variables are an `aside` named "Variables", every field labelled by its `{{name}}` (and its own label); a yes / no
variable is a switch. The template bar is a group of toggle chips (`aria-pressed` on the active one). Each output column
is a `section` named by its variant; its text is a focusable region that is `aria-busy` while it streams, and a polite
LiveStatus says "Done" or "Stopped" when a run ends. Run and Stop show their shortcut in their hint.

## Motion

On the motion engine (`play`): a chip pops in when its placeholder is complete (once, not on every keystroke), a new
variable's row rises, the columns rise one after another when a run starts. `motion={false}` or reduced motion keep it
still; your own `(el, what) => …` gets each part.

## Composed of

Textarea, TextInput, NumberInput, Toggle, Button, IconButton, Chip, CopyButton, SectionLabel, Spinner, LiveStatus
