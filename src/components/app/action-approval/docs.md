# ActionApproval

The "the assistant wants to do X" card. What will be done (a title, the tool's name, an icon), how risky it is (low,
medium, high: the card's tone), why, what will change (a list, a line diff of before and after, or the parameters as
JSON), parameters the person may edit first, a note to the assistant, and three explicit buttons: Deny, Always allow
for this session, Approve. An optional countdown denies by itself (held while the pointer or the focus is on the
card). Once decided the card folds into a one-line receipt with an Undo hook. Nothing is decided by a key press alone:
only Enter or Space on a focused button.

```tsx
<ActionApproval request={req} onDecide={(d) => resolve(d)} />
<ActionApproval title="Send the invoice to 3 customers" tool="mail.send" risk="high" timeout={30}
  changes={{ before: draft, after: final }} editable={["subject"]} note onUndo={(d) => restore(d)} />
// an agent's approve(req) hook: draw the card, return its decision
const { view, decision } = approvalCard(req);   show(view);   return decision;
```

It takes an agent's approval request as it is (`{ id, tool, title, input, danger, reason, signal }`): `danger` makes
it high risk, the signal aborting closes it as denied. No model and no network of its own.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `request` | `{ id, tool, title, input, danger, reason, signal }` | — | an agent's approval request; the props below win over its fields |
| `title` | node / accessor | `request.title` | what the assistant wants to do |
| `tool` | string / accessor | `request.tool` | the tool's name, in code type |
| `icon` | icon / `null` | by risk | |
| `risk` | `low` `medium` `high` | high when `danger`, low when it is false, else medium | the tone and the first focus |
| `reason` | node / accessor | `request.reason` | why, under the title |
| `input` | any | `request.input` | the parameters, shown as JSON unless `changes` is given |
| `changes` | lines / `{ before, after }` / node / `false` | — | what will change; `{ before, after }` draws a line diff |
| `previewOpen` | boolean | `true` | the preview starts open |
| `warning` | node / accessor | — | an Alert in the risk's tone over the buttons |
| `editable` | `true` / keys | — | parameters editable before approving (text, number, yes / no) |
| `note` | boolean | `false` | a note to the assistant, sent with the decision |
| `allowAlways` | boolean | `true` | the "Always allow for this session" button |
| `timeout` | seconds | — | denies by itself; held while hovered or focused |
| `autoFocus` | boolean | `true` | focuses Deny (high risk) or Approve when it appears, never while you type elsewhere |
| `decision` | decision / `null` / accessor | — | a decision from outside (a restored chat) shows the receipt |
| `onDecide` | `(decision) => void` | — | `{ ok, note, input, always, by, at }` |
| `onUndo` | `(decision) => unknown` | — | adds Undo to the receipt; return `false` to keep the receipt |
| `labels` | `{ approve, deny, always, undo, params, note, notePlaceholder, changes, autoDeny(s)… }` | translated | every text |
| `motion` | `rise` `fade` `false` / `(el, phase) => …` | `rise` | the entrance and the fold into the receipt |
| `class` | class | — | |

Also exported: `approvalCard(request, props)` → `{ view, decision }`, and `lineDiff(before, after)`.

## Accessibility

The card is a `group` named by its title (`aria-labelledby`); the risk is written next to the title ("High risk"), the
parameters and the changes are groups of their own, the countdown is a note that is not read out every second, and the
receipt is a `status`, so the decision is announced. The first focus goes to Deny when the risk is high (an accidental
Enter denies) and to Approve otherwise; the buttons are real buttons in a fixed order. The countdown bar runs from the
start edge (mirrored in RTL).

## Motion

On the motion engine (`play`, WAAPI): the card rises in, and folds into its receipt with a check (CheckMark) when
decided. The countdown bar shrinks with a short CSS transition (off with reduced motion). `motion={false}` / `"none"`
or reduced motion skip both; your own `(el, phase) => …` gets `"enter"` and `"decide"`.

## Composed of

Card, Badge, IconTile, JsonView, Button, Disclosure, CheckMark, Alert, TextInput, NumberInput, Toggle
