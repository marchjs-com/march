`NetworkThrottle` is a panel that makes the page behave as if it were on a slow or broken network, like the "Network
throttling" menu of a browser's developer tools but inside your own app. You pick a ready-made network (Wi-Fi, 4G, fast
3G, slow 3G, offline) or set the incoming speed, outgoing speed and latency yourself, and from then on `fetch()`,
`XMLHttpRequest` and lazy module loads wait and trickle as a real connection would. A gauge shows the speed and a live
waterfall lists the requests it slowed. It is a development and demo tool: it lets you see your loading states, retries
and offline handling without leaving the desk.

## When to use

- A tool, playground or settings page where you or your testers want to try the app on a bad connection.
- Showing a preview (an IDE's live preview, a docs demo) that must feel slow while the host page stays fast: use `scope`.
- Not for ordinary users of a production app, and not for measuring real performance: it only delays what runs through
  JavaScript's `fetch` / `XMLHttpRequest` / `throttledImport` / `throttledLoad`. Images, stylesheets and fonts the
  browser fetches itself are not slowed.
- To slow requests without any panel, use the functions it is built on: `installThrottle()` and `setThrottle()`.

## How it works

The component runs once. When it is created it calls `installThrottle()` (wrapping `fetch` and `XMLHttpRequest`; the
wrap is removed when the panel goes away) and subscribes to the throttle with `onThrottle()`. Choosing a network calls
`setThrottle()`, which is global state shared by the window, so a second panel or the code that calls `setThrottle()`
itself stay in step. Updates to the panel are batched (at most every 40 ms, every 200 ms while a request is waiting) so a
fast stream does not redraw it for every chunk.

What a throttled request does: it waits `latency` plus the time its body needs at the outgoing speed; then the response
body is streamed in 8 KB pieces at the incoming speed. When the network is offline the request fails with a `TypeError`
as a lost connection would. Moving a slider in the custom section sets that value, clears `offline`, and the preset
chips follow: a chip is pressed when the numbers match a preset exactly, otherwise the "Your own" chip is.

The sliders are on a logarithmic scale from 20 kb/s to 100 Mb/s; the far right is "No limit". Latency runs from 0 to
3000 ms.

## Props

- `scope` — a function `(stack) => boolean` choosing which calls are slowed (see `setThrottleScope`). Default: the whole
  page. The scope is set while the panel exists and the previous one is restored when it goes.
- `value` — a signal holding the `NetProfile`, kept in step in both directions: it follows `setThrottle()` calls from
  elsewhere, and setting the signal changes the network. When the panel starts and either the signal or the global state
  holds a limit, the signal's value is applied.
- `onChange` — called with the new `NetProfile` after the user picks a network or moves a slider.
- `presets` — the networks shown as chips, `NetPreset[]` (`{ id, label, profile }`). Default: `NET_PRESETS`. Accepts a
  getter.
- `gauge` — `false` hides the speed dial. Default `true`.
- `custom` — `false` hides the three sliders (Incoming, Outgoing, Latency). Default `true`.
- `requests` — `false` hides the waterfall. Default `true`.
- `max` — how many requests the waterfall lists (newest first). Default 8.
- `label` — the accessible name of the group. Default "Network speed" (translated).
- `class` — an extra class on the root `.m-nt`.

## Example

```tsx
import { NetworkThrottle, NET_PRESETS, type NetProfile } from "march/ui";
import { signal } from "march";

function DevTools() {
  // Keep the chosen network in a signal so the app can show it elsewhere
  const net = signal<NetProfile>({});
  // Only offer mobile networks
  const mobile = NET_PRESETS.filter((p) => p.id !== "wifi" && p.id !== "none");
  return <aside>
    <NetworkThrottle value={net} presets={mobile} max={5}
      onChange={(p) => console.log("network:", p)} />
    <p>{net().offline ? "Offline mode" : "Online"}</p>
  </aside>;
}

// A preview drawn from blob: modules is slowed; the page around it is not
const preview = <NetworkThrottle scope={(stack) => /blob:/.test(stack)} requests={false} />;
```

## Accessibility and keyboard

The root is a `role="group"` named by `label`. The networks are toggle chips (pressed state, Tab and Space or Enter);
the three sliders have names and spoken values ("1.4 Mb/s", "No limit", "300 ms") and use arrow keys. The gauge is
decorative (`aria-hidden`): its numbers are written next to it as text. The clear button in the request list has a name.

## Common mistakes

- Mounting several panels with different `scope`s: the scope is one global value; the last one mounted wins and each
  restores what was there before when it is removed.
- Expecting the panel to slow images or CSS: only script-driven requests are covered.
- Expecting your own `presets` labels to be translated: the built-in labels are English source text shown translated; a
  label in your own list is shown as written.
- Leaving it on a page that ships: the panel wraps the page's `fetch` for as long as it exists.
