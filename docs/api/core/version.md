`version` is a string holding the version of the March library that is running, for example `"0.3.0"`. It is a plain
constant, not a signal. It follows the package's own version number and changes when March is released.

## When to use

- Showing the version in an "About" box, a footer or a bug report: `March {version}`.
- Logging it at startup, or attaching it to error reports so you know which build failed.
- A plugin that must refuse to run on a version it does not support: compare against it.
- Feature detection: test for the feature itself (`typeof something === "function"`); a version number is a weaker guide.

## How it works

`version` is defined once in the core entry (`src/index.ts`) as a string literal. It is exported from `march` only; nothing
reads it at run time, and importing it adds a few bytes at most. The value is a semantic-version string
(`major.minor.patch`). While March is `0.x`, minor versions may still change behaviour, so compare the whole string or the
minor part, not just the major. Because it is a constant, it does not trigger updates.

## Example

```tsx
import { version } from "march";

// shown in a footer
function Footer() {
  return <footer>Built with March {version}</footer>;
}

// attached to an error report
window.addEventListener("error", (e) => {
  navigator.sendBeacon("/log", JSON.stringify({ message: e.message, march: version }));
});

// a plugin guard: needs 0.3 or later in the 0.x line
const [major, minor] = version.split(".").map(Number);
if (major === 0 && (minor ?? 0) < 3) throw new Error(`This plugin needs March 0.3+, found ${version}`);
```

## Common mistakes

- Comparing with string operators (`version >= "0.10.0"`): `"0.3.0" > "0.10.0"` as text. Split and compare numbers.
- Using it to branch on features: check for the feature; the version of a bundled copy can differ from what you
  expect.
- Expecting it to be the version of your app or of `march/ui` parts: it is only the core library's.
