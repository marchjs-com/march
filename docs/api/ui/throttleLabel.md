`throttleLabel(profile?)` returns a short name for a network: the name of the preset it matches ("4G", "Offline"), or a
summary of your own settings (`"1.2 Mb/s · 300 ms"`: incoming speed and latency). Use it for a status bar, a tab title
or a log line that says which network a test ran on.

## Parameters

- `profile` — a `NetProfile`. Default: `getThrottle()`, the network now.

## Returns

A string.

- If the profile equals one of `NET_PRESETS` (same offline flag, down, up and latency) it is that preset's `label`. The
  offline preset is passed through the translation system (`Offline`); the other labels are the preset's own text.
- Otherwise `"<down> · <latency> ms"`, with the incoming speed written by `formatSpeed()` (`∞` if unlimited) and the
  latency `0` when missing. The outgoing speed is not part of the text.

## Example

```ts
import { throttleLabel, setThrottle, getThrottle } from "march/ui";

setThrottle({ down: 9000, up: 1500, latency: 60 });
console.log(throttleLabel());                       // the label of the "4g" preset
setThrottle({ down: 1200, up: 300, latency: 300 });
console.log(throttleLabel());                       // "1.2 Mb/s · 300 ms"
console.log(throttleLabel({ offline: true }));      // "Offline" (translated)
```

## Common mistakes

- Treating it as a stable identifier: the text can be translated or a preset renamed. Compare the profile's numbers
  when you need an id.
- Expecting the upload speed in the custom text: only incoming speed and latency are shown.
