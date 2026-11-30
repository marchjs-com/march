`loadPhoneFormats()` fetches the table of national phone number formats that `phone()` needs and caches it. The table
is a separate small chunk, so a page that never shows a phone field does not download it. Calling this function yourself
is only an optimisation.

## When to use

- You know a phone field will appear (a sign-up step, a dialog) and want the formats ready before the user starts typing:
  call it early, for example when the page loads.
- You need the table itself (country, calling code, national pattern) for your own UI, such as a country picker.
- Otherwise you do not call it: `phone()` calls it for you.

## How it works

The first call starts a dynamic `import()` of the data; later calls return the same promise, so it is loaded once. The
promise resolves to a read-only list of rows `[iso, dial, national]`, for example `["GB", "44", "9999 999999"]`, for
about 50 countries; the national text is a pattern (`9` digit, `[ ]` optional). Until the table is there, a `phone()` mask
groups digits generically (`999 999 999 999[999]`); the mask's `ready` promise settles when the data arrives and the
field is then formatted again with the right groups, so a typed number is never lost.

A country that is not in the table keeps the generic grouping.

If the import fails (offline), the rejection is not cached: the call rejects, and the next call tries again.

## Example

```tsx
import { onMount } from "march";
import { TextInput } from "march/ui";
import { loadPhoneFormats, phone } from "march/mask/presets";

export function SignupStep() {
  // warm the cache while the user reads the first fields
  onMount(() => { void loadPhoneFormats(); });
  return <TextInput mask={phone({ country: "GB" })} maskValue="parsed" />;
}
```

## Common mistakes

- Awaiting it before rendering the field: not needed, the mask updates itself.
- Mutating the returned rows; they are shared by every phone mask.
