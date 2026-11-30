`semver()` is a mask for a semantic version number such as `1.4.2`, with an optional pre-release (`-beta.1`) and build
(`+build.5`) part. It keeps out characters a version cannot have and reports text that does not follow the format.

## When to use

- A version field in a release form, a package editor, a changelog tool: **semver**.
- A plain number with decimals: `number()`. A date version: **dateField**.

## How it works

It is a text mask that allows letters, digits, `.`, `+` and `-`, up to 64 characters. Nothing is inserted for the user;
the dots are typed. When the text is finished it is tested against the form `MAJOR.MINOR.PATCH`, each a run of digits,
then optionally `-` and dot-separated identifiers of letters, digits and dashes, then optionally `+` and the same. So
`1.0.0`, `2.1.0-rc.1` and `1.0.0+20260101` pass; `1.0`, `v1.0.0` and `1.0.0-` give the message "Use a version like
1.2.3". The field is complete when the text passes.

The check is the format only: it does not reject a leading zero in a number (`01.2.3` passes) or compare versions. Use
`semver` from a package for ordering.

The raw value is the text as typed. The hint is `1.0.0`.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { semver } from "march/mask/presets";

export function Release() {
  let $version = "1.4.2";
  return (
    <Field label="Version" hint="1.0.0-beta.1">
      <TextInput bind:value={$version} mask={semver()} />
    </Field>
  );
}
```

## Common mistakes

- Typing a leading `v`: the letter is allowed while typing, but the format check then fails.
- Using it to sort versions; the mask only checks the shape.
