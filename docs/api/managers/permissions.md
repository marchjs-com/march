`permissions()` returns the permission manager's instance. Browser features such as the camera, location or
notifications are behind a permission the user grants, denies, or has not decided yet. This manager turns each one into a
reactive state you can bind to, and gives one `request()` flow for all of them, so your UI can show the right thing
("Enable camera" button, "Blocked in browser settings" hint) without calling a different browser API for each feature.

## When to use

- Showing a feature's state in the UI and reacting when the user changes it in the browser settings.
- Asking for a permission properly: from a click, optionally with your own explanation first, and only after consent.
- A feature manager already does it: `notifications().request()` goes through here.
- Raw one-off access (`navigator.geolocation...`) does not need it.

## How it works

`state(name)` is reactive. The first read for a name creates its signal (initially `"prompt"`, or `"unsupported"` if the
browser lacks the feature) and queries the browser's Permissions API in the background. Changes made later in the
browser's site settings arrive through the status object's change event; `refresh(name)` queries again by hand. Where the
Permissions API does not answer (some browsers for some names), the manager keeps `"prompt"`, and for notifications reads
`Notification.permission`.

`request(name, opts?)` resolves to a `RequestResult`: a state (`"granted"`, `"denied"`, `"prompt"`, `"unsupported"`) or
`"blocked"`. In order:

1. `"unsupported"` features return at once.
2. If the config ties this permission to a consent category (`consent: { geolocation: "preferences" }`) and the user has
   not agreed to it, nothing is asked and the result is `"blocked"`.
3. `"granted"` returns immediately; a request already running returns the current state.
4. `opts.rationale()` (your own dialog, true or false) runs first when the state is `"prompt"`; `false` gives `"blocked"`
   without a browser prompt.
5. The built-in flow for the feature runs (or a custom one from `config.requesters`) and the final state is read back
   from the browser when it can tell.

Built-in flows exist for `geolocation`, `notifications`, `camera`, `microphone`, `clipboard-read`, `clipboard-write`,
`persistent-storage`, `screen-wake-lock` and `midi`. Camera and microphone open the device and stop the tracks again.

## Members

`state(name)`, `supported(name)`, `consented(name)` (true when no consent is configured), `allowed(name)` (granted and
consented: the app may use it now), `pending(name)` (a request waits for the user, reactive), `request(name, opts?)`,
`refresh(name)`. Events: `permission:change` (`{ name, state }`), `permission:request`, `permission:result`.

## Example

```tsx
import { permissions, configurePermissions } from "march/managers";

configurePermissions({ consent: { geolocation: "preferences" } });

export function LocateMe() {
  const p = permissions();
  return (
    <>
      <If when={() => p.state("geolocation") === "denied"}>
        <p>Location is blocked. Allow it in your browser's site settings.</p>
      </If>
      <button
        disabled={p.pending("geolocation")}
        on:click={() => p.request("geolocation", { rationale: () => confirm("We use your location to find shops near you.") })}
      >
        Use my location
      </button>
    </>
  );
}
```

## Common mistakes

- Calling `request()` on load: browsers ignore prompts without a user action.
- Treating `"blocked"` as the browser's denial: it means consent or your rationale stopped the request.
- Checking only `state()` before using a feature that needs consent: use `allowed()`.
