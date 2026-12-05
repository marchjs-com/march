# ProfileCompletion

How complete a profile is. A meter (a ProgressRing with the percent inside, or a Progress bar) glides to the new value
when a step is done. The steps list what is missing, each with its weight ("+30%") and an action button; done steps
are ticked. The open step that adds the most is highlighted as the next best step. At 100% the list folds away under
a short, quiet celebration (the meter swells a little, a tick pops in beside the heading), `onComplete` is called once
and a toggle shows the steps again. UI only: actions are a hook prop (a returned promise shows a busy button, a
rejection its message) and the app marks steps done.

```tsx
import { ProfileCompletion } from "march/account";

<ProfileCompletion
  steps={[
    { id: "photo", label: "Add a photo", weight: 2, done: !!user.photo },
    { id: "bio", label: "Write a short bio", hint: "Two sentences are enough", done: !!user.bio },
    { id: "phone", label: "Verify your phone", weight: 3, action: "Verify", done: user.phoneVerified },
  ]}
  onAction={(step) => openEditor(step.id)} onComplete={() => toast("All set")} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `steps` | `{ id, label, hint, weight, done, action, icon }[]` / accessor | | required; the percent is the done weight over the whole (weight default 1) |
| `onAction` | `(step) => Promise?` | | a step's action button (busy while the promise runs, its error under the step); without it no buttons |
| `onComplete` | `() => void` | | called once when the percent reaches 100 (not when it starts there) |
| `variant` | `ring` · `bar` | `ring` | the meter |
| `weights` | `boolean` | `true` | each open step's share ("+30%") |
| `next` | step id · `false` | the open step that adds the most | the highlighted next best step |
| `collapse` | `boolean` | `true` | fold the list at 100% (a toggle shows it again) |
| `celebrate` | `boolean` | `true` | the quiet celebration at 100% |
| `hideDone` | `boolean` | `false` | leave out the done steps |
| `renderStep` | `(step) => node` | | a step's text |
| `checkIcons` | `{ yes, no }` | ✓ and an empty disc | the CheckMark glyphs |
| `labels` | `{ title, complete, left(n), next, action, weight(p), done, todo, show, hide, meter, failed }` | translated | every text |
| `motion` | `slide` · `fade` · `none` · `false` · `(list, complete) => playback` | `slide` | how the list folds; off also stops the meter gliding and the celebration |
| `class` | | | |

## Accessibility

The component is a `section` named by its heading ("Complete your profile", then "Your profile is complete"). The ring
is an image named "Profile completion: 60% of 100" (the bar a `progressbar` with the same name); the number of steps
left is a polite live region, so finishing a step is heard. Each step's tick carries its state as text ("Done" / "To
do"); action buttons are named with the step ("Verify: Verify your phone") and say `aria-busy` while their hook runs;
an error is an alert under its step. The fold toggle has `aria-expanded`. With reduced motion or `motion={false}`
nothing moves and the list folds at once.

## Composed of

ProgressRing or Progress (the meter), CheckMark (ticks), Button (actions, the toggle), Badge (next best step, weights).
