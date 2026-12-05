# DeleteAccount

The danger zone of an account page, made so nobody deletes an account by accident and nobody is trapped either. It
says what will be deleted (a list) and what stays (invoices and records the law requires, kept apart and deleted
after the legal period), asks why (optional reason chips and a feedback field), offers "Download your data first", and
asks for a typed confirmation (the e-mail address or a word, any case) before the danger button unlocks; the button
asks once more in a confirm dialog. When your `onDelete` resolves, the account is in its grace period: "Your account
will be deleted on 4 Jan", the days left on a bar, and **Cancel deletion** (your undo hook) until then.

It is UI only: nothing is deleted here. The grace state comes from your app (`scheduled`, live: the date your server
keeps) or from what `onDelete` resolves (a date, `{ deleteAt }`, or nothing: `graceDays` from the `now` clock).

```tsx
import { DeleteAccount } from "march/account";

<DeleteAccount
  confirmWith={user.email}
  scheduled={() => $account.deleteAt}
  onDelete={async ({ reason, feedback }) => (await api.scheduleDeletion({ reason, feedback })).deleteAt}
  onCancelDeletion={() => api.cancelDeletion()}
  onExport={() => navigate("/settings/privacy#export")} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `deletes` | `unknown[]` / accessor | a general list | what will be deleted (texts or nodes) |
| `keeps` | node / text / `false` | a retention note | what stays and why |
| `reasons` | `(string \| { value, label })[]` / `false` | five general reasons | the optional reason (ChoicePicker) |
| `feedback` | `boolean` | `true` | the free feedback field |
| `confirmWith` | `string` | "DELETE" (translated) | what must be typed (case does not matter) |
| `confirmDialog` | `boolean` | `true` | ask once more in a confirm dialog (loaded on first use) |
| `onDelete` | `({ reason, feedback }) => Promise<When \| { deleteAt } \| void>` | | schedules the deletion; busy and error from its promise |
| `scheduled` | `Date \| ms \| ISO \| null` / accessor | | the app's deletion date: shows the grace state |
| `graceDays` | `number` | `30` | the grace period when `onDelete` gives no date |
| `onCancelDeletion` | `() => unknown` | | the "Cancel deletion" button |
| `onExport` | `() => unknown` | | the "Download your data first" link |
| `now` | `() => Date \| number` | real time | the clock of days left and the default date |
| `labels` | `DeleteAccountLabels` | translated | every text (`typeToConfirm(word)`, `scheduled(date)`, `daysLeft(n)` …) |
| `icons` | `{ warning, item, grace, export }` | glyphs | own icons, `false` hides one |
| `motion` | `rise` · `fade` · `none` · `false` · `(el, state) => playback` | `rise` | how the grace state and the form come in |
| `class` | | | |

## Accessibility

The part is a `section` named "Delete your account" (`labels.title`). The confirmation is a labelled text field
("Type DELETE to confirm"); Enter in it deletes once it matches. The danger button stays disabled until then, is
`aria-busy` while the hook runs, and the confirm dialog is an `alertdialog` whose Cancel has the focus (a danger
question). The grace state is a `status`, so it is read when it appears; "Deletion cancelled" is said politely. Hook
errors show in an Alert (`role="alert"`). With reduced motion or `motion={false}` the states change without movement.

## Composed of

Button (danger, undo, export link), TextInput and Field (type to confirm), Textarea and Field (feedback), ChoicePicker
(reason), Progress (days of the grace period), Alert (errors), LiveStatus (spoken result), the confirm dialog of Dialog
(loaded with the first deletion).
