`audioVarNames(vars)` answers one question: given the `vars` prop of an `AudioReactive`, which CSS custom property
does each of the five readings (`level`, `bass`, `mid`, `treble`, `peak`) get written to? AudioReactive calls it on
every reading; it is exported so that code which works next to an AudioReactive (a stylesheet generator, a test, a
component that reads the same variables) can resolve the names with exactly the same rules instead of copying them.
In ordinary app code you rarely need it: write the `vars` you want on the AudioReactive and read those names in CSS.

## Parameters

- `vars` — the same value the `vars` prop takes, or an accessor returning it:
  - `undefined`: every reading under its default name, `--m-level` … `--m-peak`.
  - a list such as `["level", "bass"]`: the listed readings under their default names; the others are not written.
  - an object such as `{ level: "--talk", peak: false }`: a string renames that reading (a name without a leading
    `--` gets one: `"talk"` becomes `--talk`), `false` leaves it out, and a reading that is not mentioned keeps its
    default name.

## Returns

An object with all five keys. Each value is the CSS variable name, or `null` when that reading is not written.

## Example

```ts
import { audioVarNames } from "march/ui";

audioVarNames(undefined);
// { level: "--m-level", bass: "--m-bass", mid: "--m-mid", treble: "--m-treble", peak: "--m-peak" }
audioVarNames(["level"]);
// { level: "--m-level", bass: null, mid: null, treble: null, peak: null }
audioVarNames({ level: "talk", peak: false });
// { level: "--talk", bass: "--m-bass", mid: "--m-mid", treble: "--m-treble", peak: null }
```

## Common mistakes

- Expecting a list to rename: a list only chooses readings; use the object form to rename.
- Forgetting that the object form keeps unmentioned readings: `{ level: "--talk" }` still writes the other four
  under their default names. Set them to `false` to leave them out.
