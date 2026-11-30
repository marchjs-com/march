`configurePermissions` connects browser permissions (location, notifications, camera, microphone and others) to your
consent categories, and lets you add or replace the way a permission is requested. The permissions manager
(`permissions()`) shows the state of each feature as a signal and has one `request()` flow for all of them. This
function sets the rules of that flow.

## When to use

- A browser permission must wait for the person's agreement to a consent category first (for example `geolocation`
  needs "preferences").
- A permission has no built-in request flow, or you want your own for it (a custom hardware API).
- The defaults (no consent link, built-in prompts) are enough for you: skip it.

## How it works

`configurePermissions(config)` merges the options and disposes the live manager; the next `permissions()` call builds a
new one. `request(name)` then works like this: if the permission is tied to a category and that category is not
granted, it resolves `"blocked"` without showing a browser prompt. If you pass a `rationale` that returns false, it
also resolves `"blocked"`. Otherwise the requester for that name runs and returns the new state. The built-in requesters
cover geolocation, notifications, camera, microphone, clipboard read and write, persistent storage, wake lock and MIDI.
The managers that use a permission (`locator()` for geolocation, `notifications()`) check `consented()` before asking.

## Parameters

- `config.consent` — `Partial<Record<string, ConsentCategory>>`: permission name to consent category (`"necessary"`,
  `"preferences"`, `"analytics"`, `"marketing"`, `"thirdParty"`). Default `{}`: nothing is gated.
- `config.requesters` — `Record<string, () => Promise<PermissionState>>`: your own request flows by permission name;
  they win over the built-in ones. Each returns `"granted"`, `"denied"`, `"prompt"` or `"unsupported"`.

## Returns

Nothing (`void`).

## Example

```ts
import { configurePermissions, permissions } from "march/managers";

configurePermissions({
  consent: { geolocation: "preferences", camera: "thirdParty" },
  requesters: {
    // A custom feature: ask through our own API
    "nfc": async () => {
      try { await new (window as any).NDEFReader().scan(); return "granted"; } catch { return "denied"; }
    },
  },
});

// From a click handler only
const state = await permissions().request("camera");
```

## Common mistakes

- Requesting on page load: browsers ignore or punish prompts without a user action.
- Gating a permission on a category but never showing the consent banner: the request stays `"blocked"` forever.
- Reconfiguring at run time: cached states are dropped and re-queried.
