`parseLedJson(text)` reads the text of a `.led.json` file into a sprite object that PixelSprite, LedBoard and
`defineSprite` accept. It is the loader for pixel drawings stored as files, fetched from a server or saved by an
editor. It never throws: text that is not valid JSON, or JSON without a proper `frames` list, gives `null`.

## When to use

- A sprite arrives as text (a file, a `fetch` response, user input, localStorage): **parseLedJson**, then pass the
  result to `<PixelSprite sprite={…}>` or register it with `defineSprite`.
- A sprite written in your code: no parsing needed; write the object directly.

## How it works

The `.led.json` format is `{ "w": 8, "h": 8, "fps": 4, "loop": true, "palette": { "r": "#ff3355" }, "frames": [["..rr..",
".rrrr."], …] }`. Only `frames` is required: it must be an array whose items are arrays of strings (one string per
row). That is the only check: the other fields are passed through as they are, without type checks, and an empty
`frames` array is accepted. The returned object is the parsed JSON itself.

## Parameters

- `text` — the JSON text.

## Returns

The sprite object, or `null` when the text is not JSON or `frames` is missing or not a list of string rows.

## Example

```tsx
import { query } from "march/data";
import { appUrl } from "march/base";
import { PixelSprite, parseLedJson } from "march/led";

// load a sprite file from the app's public folder
function Mascot() {
  const sprite = query(async ({ signal }) => {
    const res = await fetch(appUrl("sprites/mascot.led.json"), { signal });
    const s = parseLedJson(await res.text());
    if (!s || !s.frames.length) throw new Error("Not a valid .led.json file");
    return s;
  });
  // until it loads (or if it fails) the screen shows the built-in heart
  return <PixelSprite sprite={sprite() ?? "heart"} pitch={8} label="Our mascot" />;
}
```

## Common mistakes

- Trusting the result fully: `fps`, `palette` and `w` / `h` are not validated, and `{"frames":[]}` passes but cannot be
  drawn. Check `frames.length` (and the fields you rely on) for untrusted input.
- Passing the parsed object of `JSON.parse` yourself and skipping the check: use `parseLedJson` so broken files give
  `null` instead of an exception later.
