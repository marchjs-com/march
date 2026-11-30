`EditForm` is a complete "open a record, edit it, save it" form. You give it a schema (the fields), a `load()` function that
fetches the record, and a `save()` function that stores it. It shows a loading skeleton while the record loads, an error
box with Retry if loading fails, then the form with a **Reload** button, an "Unsaved changes" badge, and a Reset / Save bar
that only enables Save when something changed. When saving it can first ask the person for a **reason** (for audited
changes), and afterwards it shows a "Saved" notice and reloads.

## When to use

- A settings or profile screen, an admin "edit user" page: a saved record that is fetched, changed and written back: **EditForm**.
- A form that creates something from empty values or has no loading step: use `Form` (or `useForm` with your own layout).
- A multi-step flow: `Wizard`.

## Props

- `schema`: the fields, a `schema()` or a plain spec.
- `load()`: returns a promise of the record. The result fills the form and becomes the baseline for "changed". Called on
  mount and again on Reload.
- `save(values, { reason, changed })`: stores the values. `changed` holds only the fields that differ from the loaded
  record (deep comparison), handy for PATCH requests; `reason` is set when a reason was asked. Its return value goes to
  `onSaved`.
- `reason`: a number (minimum characters) or `{ min, title, message, purposes, danger }`; `false` / unset = no prompt. A
  dismissed or empty reason cancels the save silently.
- `title`, `description`: header above the form.
- `sections`: titled groups of fields `[{ title, description, fields, cols }]`; `layout` (`"stack"` | `"grid"`) and `cols`
  (default 2) arrange the fields.
- `submitLabel`: text of the Save button (default "Save"). `successMessage`: toast text, or `false` for none (default "Saved").
- `onSaved(result, values)`: called after a successful save.
- `readonly`: shows the values without editing and hides the action bar.
- `extra(form)`: extra buttons for the action bar.
- `useResult`: when true and `save` returns an object, the form is reset from it; otherwise the record is reloaded with `load()`.
- `validateOn`: `"blur"` (default), `"change"` or `"submit"`. `confirmLeave`: warn before leaving with unsaved changes.
- `ask`, `notify`: replace the reason dialog and the success notice (defaults: `askReason` dialog, `toast`).
- `class`: extra classes on the section.

## How it works

EditForm owns a form controller (`useForm`) and a small state: loading, error or ready. A newer `load()` call wins over an
older one still in flight. On submit the form is validated, then the reason prompt runs if configured, then `save`. After
success the form is reloaded quietly (no skeleton) so it shows what the server really stored. The Reset button restores
the loaded values; Save is disabled until something changed.

## Example

```tsx
import { EditForm } from "march/ui";

const fields = {
  name: { type: "text", label: "Name", required: true },
  email: { type: "email", label: "Email", required: true },
};

export const EditUser = (props: { id: string }) => (
  <EditForm
    schema={fields}
    title="Edit user"
    load={() => api.users.get(props.id)}
    save={(values, { changed, reason }) => api.users.patch(props.id, changed, reason)}
    reason={{ min: 10, title: "Why are you changing this?" }}
    confirmLeave
  />
);
```

## Common mistakes

- Making `load` return something other than the record's fields (a wrapper such as `{ data }`): it is passed to the form as is.
- Expecting `save` to receive only changed fields: the first argument is all values; use `changed` from the context.
- Throwing a plain error from `save` and expecting field messages: throw `{ fieldErrors: { name: "Taken" } }` to show them per field.
