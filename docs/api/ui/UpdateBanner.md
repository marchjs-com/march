`UpdateBanner` tells people who keep your app open for days that a new version has been deployed. It quietly checks a
small text file; when its content changes, a floating notice appears ("A new version is available") with a **Reload**
button. Without it, a long-lived tab keeps running old code until someone happens to refresh.

## When to use

- A single-page app that people leave open (dashboards, admin tools, editors): place one `<UpdateBanner />` in the app
  shell.
- `march build` writes `build.txt` for you: a short id that changes whenever the output changes (the service worker's
  version), served with `Cache-Control: no-cache` by the `_headers` it writes. To use your own id (a commit hash, a
  release name), put a `build.txt` in `public/`; it wins. Built another way, your deploy writes the file.
- Showing a message about something else: use an `Alert` or `toast`. This component is only about "new deploy".
- Auto-updating without asking: do not use it; it only informs and lets the person choose when to reload.

## How it works

`UpdateBanner` runs once and returns a function that draws the notice only when needed. When created, it:

1. fetches `url` (default `"/build.txt"`, with `cache: "no-store"` so the browser cannot answer from cache) and remembers
   the text as the **baseline**: the version this tab is running;
2. repeats the check every `every` minutes (default 5; at least 0.1) and each time the tab becomes visible again;
3. when a later response is non-empty and different from the baseline, marks the page stale and shows the banner.

A failed request, a non-OK status or being offline is ignored, and the next tick tries again; it never shows an error.
The check is reported as a background load, so a global loading indicator does not flash for it. Once stale it stops
polling. The timer and the visibility listener are removed with the owner (when the component is disposed).

The banner is an `Alert` (neutral tone, no icon, dismissable) drawn as a floating pill with a primary small Button. The
**x** hides it for the rest of the page's life; the Reload button calls `onReload` or, by default,
`location.reload()`.

## Props

- `url` — where the build id lives (default `"/build.txt"`). Any text file or endpoint whose body changes per deploy.
- `every` — minutes between checks (default `5`, minimum `0.1`).
- `text` — the message (default "A new version is available"). A string or a function; translated by default via `t`.
- `reloadText` — the button label (default "Reload").
- `onReload` — what the button does instead of reloading the page, for example saving a draft first.
- `class` — extra classes on the banner.

## Example

```tsx
import { UpdateBanner } from "march/ui";

export function App(props: { children?: unknown }) {
  return <>
    {props.children}
    <UpdateBanner
      every={2}
      text="A new version of the console is ready."
      onReload={async () => {
        await saveDraftsToStorage();
        location.reload();
      }}
    />
  </>;
}
```

## Accessibility and keyboard

The banner is a status region (polite), so a screen reader announces the message when it appears without interrupting. The Reload and dismiss buttons
are normal buttons in the Tab order. Because the app never reloads by itself, nothing moves under the user while they
work.

## Common mistakes

- No `build.txt` (an app not built with `march build`, or a `public/build.txt` that never changes): the banner never
  appears. Let `march build` write it, or change your own id every release.
- A file that is cached by a CDN for a long time: the check sees the old value; serve it with a short cache or no
  cache.
- Putting it on a page that is rendered many times: each instance polls separately; keep one in the app shell.
- Expecting it to show if the new version was deployed before the tab loaded: the baseline is the first value this tab
  reads, so that tab is already current.
