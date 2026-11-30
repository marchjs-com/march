`askReason()` opens a small modal dialog that asks the person **why** they are about to do something and resolves with
the reason they wrote. It is meant for audited actions: viewing someone's private data, overriding a limit,
refunding an order, deleting on behalf of a customer. The reason must be at least `min` characters long, and you can
also ask for a purpose from a fixed list, so your audit log gets both a category you can filter on and free text.

## When to use

- An action whose log entry must say why it happened (admin tools, support consoles, health or finance data):
  **askReason()**.
- A plain yes / no without a justification: **confirm()**.
- Any other single text value (a name, a link): **prompt()**.

## How it works

`askReason` is built on `openDialog` (size `sm`). The body shows your `message`, then, when `purposes` is a non-empty
list, a `Select` labelled "Purpose", then a multi-line "Reason" field with a counter under it ("12 / 10": trimmed length
/ minimum). The reason field gets the initial focus. Pressing the confirm button (default "Continue"), or Ctrl+Enter /
Cmd+Enter in the field, checks in this order: a purpose is chosen (when purposes are given), then the trimmed reason
has at least `min` characters. A failed check shows its message under the field and keeps the dialog open; changing
the field clears it. Cancel, Escape, the scrim and the × resolve `null`.

## Parameters

All optional, in one object:

- `title` — heading (default "Reason", translated). `message` — a paragraph that explains what will be logged.
- `min` — minimum length of the trimmed reason. Default `10`.
- `purposes` — `[{ value, label }]`. When non-empty, a purpose must be chosen and the result becomes an object.
- `danger` — `true`: the confirm button uses the `danger` variant.
- `ok` / `cancel` — button labels (default "Continue" / "Cancel").
- `labels` — your own texts: `reason` and `purpose` (field labels), `choose` (the empty choice of the list),
  `choosePurpose` (error when no purpose is chosen), `tooShort(min)` (error for a short reason).
- `counter` — `false` hides the "n / min" counter. Default `true`.
- `dialog` — the look of the dialog: `size`, `class`, `target`, `closeButton`, `closeLabel`, `motion`.

## Returns

- Without `purposes`: `Promise<string | null>`, the trimmed reason.
- With `purposes`: `Promise<{ category, text } | null>`, where `category` is the chosen purpose's `value`.
  TypeScript picks the right type from the options you pass.

## Example

```tsx
import { askReason, Button } from "march/ui";

function OpenPatientRecord(props: { id: string; open: (id: string) => void; audit: (e: object) => Promise<void> }) {
  const onOpen = async () => {
    const answer = await askReason({
      title: "Open a patient record",
      message: "Access to records is logged with your name and reason.",
      min: 15,
      purposes: [
        { value: "treatment", label: "Treatment" },
        { value: "billing", label: "Billing" },
        { value: "support", label: "Support request" },
      ],
      ok: "Open record",
    });
    if (!answer) return; // cancelled
    // answer is { category, text } because purposes were given
    await props.audit({ record: props.id, purpose: answer.category, reason: answer.text });
    props.open(props.id);
  };
  return <Button on:click={onOpen}>Open record</Button>;
}
```

## Accessibility and keyboard

Both fields are labelled through `Field`, and each error is linked to its field. Enter inserts a new line in the
reason; Ctrl+Enter / Cmd+Enter submits; Escape cancels; focus returns to the opener.

## Common mistakes

- Treating the result as a string when `purposes` are given: it is `{ category, text }`.
- Setting `min` to `0` to make the reason optional: then a single press of Continue logs an empty reason. If no reason
  is needed, use `confirm()`.
- Writing the audit entry before awaiting the result: log only after a non-null answer.
