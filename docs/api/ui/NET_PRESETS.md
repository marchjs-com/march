`NET_PRESETS` is the ready-made list of networks that `<NetworkThrottle />` shows as chips: the same set a browser's
developer tools offers. Each entry is a `NetPreset`: `{ id, label, profile }`, where `profile` is a `NetProfile` you
can pass straight to `setThrottle()`.

## What is in it

| `id` | Down | Up | Latency |
|---|---|---|---|
| `none` | no limit | no limit | 0 |
| `wifi` | 30 000 kbit/s | 15 000 kbit/s | 2 ms |
| `4g` | 9 000 kbit/s | 1 500 kbit/s | 60 ms |
| `fast3g` | 1 440 kbit/s | 675 kbit/s | 563 ms |
| `slow3g` | 400 kbit/s | 400 kbit/s | 2000 ms |
| `offline` | every request fails | | |

The array is typed read-only. Its order is: no limit, Wi-Fi, 4G, fast 3G, slow 3G, offline.

## When to use

- To build your own "network" menu with the same options (`NET_PRESETS.map(...)`, then
  `setThrottle(p.profile)`).
- To pass a trimmed or extended list to `<NetworkThrottle presets={…} />`: `NET_PRESETS.filter((p) => p.id !== "wifi")`
  or `[...NET_PRESETS, { id: "edge", label: "EDGE", profile: { down: 240, up: 200, latency: 840 } }]`.
- In tests: `setThrottle(NET_PRESETS.find((p) => p.id === "slow3g")!.profile)`.

## Example

```tsx
import { NetworkThrottle, NET_PRESETS, setThrottle } from "march/ui";

const mobile = NET_PRESETS.filter((p) => ["4g", "fast3g", "slow3g", "offline"].includes(p.id));

function Tools() {
  return <div>
    {/* The panel with only mobile networks */}
    <NetworkThrottle presets={mobile} />
    {/* Or drive it yourself */}
    <button on:click={() => setThrottle(mobile[0]!.profile)}>Try 4G</button>
  </div>;
}
```

## Common mistakes

- Reading `label` as English: the labels are written in Turkish in the list ("Kısıtsız", "Hızlı 3G", "Yavaş 3G"); only
  the panel and `throttleLabel()` translate the offline entry. Give your own `label`s in a custom list.
- Changing an entry in place: the list is shared by every panel. Build a new array instead.
