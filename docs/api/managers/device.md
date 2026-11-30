`device()` returns the device manager: what the machine in front of the user can do. It answers questions like "is this
a phone?", "is the connection slow?", "is the battery nearly empty?", "does the browser support sharing or WebGPU?", so
the app can decide whether to do the heavy thing here: autoplay a video, load 4K images, run a particle effect. It is
about capability, not layout. For breakpoints, orientation, pointer type and dark mode use `viewport()`.

## When to use

- Deciding how much work to do: `d.lowEnd()`, `d.slowNetwork()`, `d.battery()`.
- Feature detection with one vocabulary: `d.supports("share")` instead of writing `"share" in navigator` each time.
- Showing diagnostics (network type, memory, storage quota) in a settings or support panel.
- Layout and responsive design: **viewport**, not device. Permissions (camera, location) belong to `permissions()`.

## How it works

`device()` creates the manager on first call and returns the same `Device` every time. Everything is read from the
browser; nothing is asked of the user.

- **Reactive**: `network()` (follows `navigator.connection` changes), `pixelRatio()` (changes with zoom or when the
  window moves to another screen), `battery()`, and everything computed from them (`slowNetwork()`). Use them inside
  JSX or an effect and the UI updates.
- **Fixed for the session**: `touch()`, `touchPoints()`, `memory()`, `cores()`, `mobile()`, `platform()` and
  `supports()`. `supports()` is computed once per feature and cached.
- `battery()` starts listening only when first read. It returns `null` until the browser answers and on browsers
  without the Battery API (Safari, Firefox).
- `memory()` and `network()` rely on APIs some browsers do not offer (`deviceMemory`, `connection`). Then `memory()` is
  `null` and `network()` has `type` and `effectiveType` `"unknown"`, `downlink` and `rtt` `null`.
- `lowEnd()` is true when memory is at or below `lowMemory` (default 2 GB) **or** cores at or below `lowCores` (default
  2). An unknown value never makes it true. `slowNetwork()` is true for Save-Data, a `2g` / `slow-2g` effective type or
  an rtt above 600 ms.
- Events on the `managers` channel: `device:network` and `device:battery`.

## Methods

- `touch()` / `touchPoints()` — touch is possible (`maxTouchPoints > 0`), even when the main pointer is a mouse.
- `memory()` / `cores()` — approximate RAM in GB and logical cores, or `null`.
- `mobile()` — a phone or tablet, from `userAgentData.mobile`, else from the user agent string. `platform()` — the OS name.
- `network()` — `{ type, effectiveType, downlink, rtt, saveData }`.
- `storage()` — promise of `{ usage, quota, persisted }` for this origin, or `null` where unsupported.
- `supports(feature)` / `features()` — one feature, or all, from the `DeviceFeature` list (`share`, `vibrate`, `webgl2`,
  `webgpu`, `bluetooth`, `wakeLock`, `viewTransitions`…).
- `vibrate(pattern)` — vibrates where allowed; returns whether it ran.

## Example

```tsx
import { device } from "march/managers";
import { If, Else } from "march";

function Hero(props: { video: string; poster: string }) {
  const d = device();
  // reactive: switches when the connection gets slow
  const light = () => d.slowNetwork() || d.lowEnd();
  return <section class="hero">
    <If when={() => !light()}>
      <video src={props.video} autoplay muted loop />
      <Else><img src={props.poster} alt="" /></Else>
    </If>
    <If when={() => d.supports("share")}>
      <button on:click={() => navigator.share({ url: location.href })}>Share</button>
    </If>
  </section>;
}
```

## Common mistakes

- Using `mobile()` to pick a layout: a tablet with a keyboard or a narrow desktop window break that guess. Use
  `viewport()` for layout.
- Treating `null` as "no" and `"unknown"` as a value: `memory()` null means the browser does not tell, not zero.
- Reading `battery()` once into a constant: it is reactive only when read inside a binding or effect.
- Relying on `network()` for correctness. It is an estimate; Safari and Firefox report nothing.
