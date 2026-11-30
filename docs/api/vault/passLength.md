`passLength(passphrase)` returns how many characters a passphrase has, counted the way the vault counts them: after
Unicode NFC normalization, one per code point. So `"é"` typed as `e` plus a combining accent is 1, and an emoji is 1,
not 2 as `string.length` would say.

## When to use

- An unlock form that submits by itself the moment the person has typed as many characters as the stored passphrase:
  compare `passLength(input)` with `vault.info().length`. That value is there when the vault was made with
  `rememberLength` on (the default).
- Showing "7 / 10" while someone chooses a passphrase, with `minLength` in mind (`minLength` counts the same way, so the
  number you show matches the check).

In ordinary code you rarely need it: `create` and `unlock` already normalize the text themselves.

## Parameters and result

- `passphrase` — the text.
- Returns a `number`: the characters after NFC.

## Example

```ts
import { createVault, passLength } from "march/vault";

const vault = createVault();

// Called on every input event of the unlock field.
export async function onType(text: string): Promise<void> {
  const expected = vault.info().length; // undefined when the length was not kept
  if (expected && passLength(text) === expected) {
    const ok = await vault.unlock(text);
    if (!ok) console.log("wrong passphrase");
  }
}
```

## Common mistakes

- Using `text.length` for the same check: it counts UTF-16 units and does not normalize, so it disagrees on accents
  and emoji.
- Trying the unlock on every keystroke when the length is unknown: each wrong try counts toward the slow-down.
