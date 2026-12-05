# OnboardingChecklist

The "Get started" card of a new account: a progress ring with "3 of 5" and the steps that make the product useful
(add a logo, invite a teammate, connect a calendar). Each step has a title, a description and an action button wired
to your hook, and may be skipped; finished steps tick with a drawn check and the next one opens by itself. The card
folds into a small pill that keeps the progress (and floats in the corner with `floating`), can be dismissed, and at
100% plays a short, quiet burst and shows a final message. Which steps are done is yours (`bind:done`) or its own.

```tsx
import { OnboardingChecklist } from "march/guide";

const steps = [
  { id: "profile", title: "Complete your profile", description: "A photo and a short bio.", action: "Edit profile" },
  { id: "invite", title: "Invite a teammate", action: "Invite", skippable: true },
  { id: "calendar", title: "Connect your calendar", action: "Connect" },
];
let $done: string[] = ["profile"]
<OnboardingChecklist steps={steps} bind:done={$done} floating
  onAction={async (step) => { await openStep(step.id); return true }} onDismiss={() => settings.hideChecklist()} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `steps` | `{ id, title, description?, action?, icon?, skippable? }[]` | | `action: false` hides the button |
| `done`, `setDone` | `string[]` | own | done ids (`bind:done`) |
| `skipped`, `setSkipped` | `string[]` | own | skipped ids (`bind:skipped`); a skipped step counts as finished |
| `onAction` | `(step) => unknown \| Promise` | | the step's button; `true` (or a promise of it) marks it done; busy and error from the promise |
| `onSkip`, `onComplete`, `onDismiss` | | | Skip; once at 100%; the dismiss button (shown when given) |
| `title` | text / node | "Get started" | the heading |
| `collapsed`, `setCollapsed`, `defaultCollapsed` | `boolean` | own, `false` | folded into the pill (`bind:collapsed`) |
| `collapsible` | `boolean` | `true` | the fold button |
| `floating` | `boolean` | | pinned to the bottom end corner of the screen |
| `ring` | `boolean` | `true` | the progress ring |
| `celebrate` | `boolean` · `(el) => playback` | `true` | the burst at 100% |
| `finalMessage` | `true` · `false` · node | message | what replaces the steps at 100% (`false`: the steps stay) |
| `color` | colour token | accent | ring, checks and actions |
| `labels` | `{ title, progress(n, total), start, skip, done, notDone, skipped, collapse, expand, dismiss, complete, completeText }` | translated | every text |
| `motion` | `pop` · `none` · `false` · `(el, phase) => playback` | `pop` | the card / pill pop, the drawn checks, the burst |
| `class` | | | |

## Accessibility

The card is a `section` named by its heading; "3 of 5" is a polite live region, so finishing a step is announced. Each
step header is a button (ListRow) with `aria-expanded` that opens its panel (a `region` named by the header, `inert`
while closed); ↑ ↓ Home End move between headers and each stays a Tab stop. The check before a title says "Done",
"Not done" or "Skipped" (CheckMark). Action buttons show busy (`aria-busy`); a failed action is said by a `role="alert"`
line. Folding moves focus to the pill (named "Get started, 3 of 5. Show checklist", `aria-expanded="false"`) and
opening moves it back to the fold button. With reduced motion or `motion={false}` nothing pops, checks appear without
being drawn and there is no burst.

## Composed of

ProgressRing (the progress), ListRow (each step header), CheckMark (done / not done / skipped), Button (actions, Skip,
the pill), IconButton (fold, dismiss).
