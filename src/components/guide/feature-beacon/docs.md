# FeatureBeacon

A pulsing dot on a corner of something new, the quiet way to say "this is new" without a tour. It wraps its child, or
hangs on another element (`target`: a selector or an element). Pressing the dot opens a Popover tip: an optional image
or short video, a "New" badge, the title, a line of text, "Got it" and an optional "Learn more" hook. Once the tip has
been seen the dot goes away for good: remembered per `id` in localStorage through the storage manager, or yours with
`seen` / `onSeen` (an account setting on the server, say).

```tsx
import { FeatureBeacon } from "march/guide";
import { Button } from "march/ui";

<FeatureBeacon id="shared-folders" title="Shared folders" text="Invite people to a folder and work on it together."
  onLearnMore={() => navigate("/help/shared-folders")}>
  <Button icon="lucide:folder">Folders</Button>
</FeatureBeacon>
<FeatureBeacon id="export-pdf" target="#export-button" corner="top-start" title="Export as PDF" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `id` | `string` | | the feature; the seen state is kept under it |
| `title`, `text` | text / node | | the tip's title and line |
| `media` | node | | an image or video above the title (Picture, a clip) |
| `children` | node | | what the dot sits on |
| `target` | selector · element · `() => element` | | hang the dot on this element instead (an overlay beside it, at its offsets: never nested inside it) |
| `corner` | `top-end` · `top-start` · `bottom-end` · `bottom-start` · `center` | `top-end` | logical: mirrored in RTL |
| `placement` | Popover placement | `bottom-start` | side of the tip; flips when there is no room |
| `seen` | `boolean` | | controlled: no dot while true |
| `onSeen` | `(id) => void` | | once, when the tip has been seen (closed in any way) |
| `remember` | `boolean` | `true` (`false` with `seen`) | keep the seen state in localStorage (storage manager, key `beacon.<id>`) |
| `onLearnMore` | `() => void` | | shows "Learn more" |
| `color` | colour token | accent | the dot |
| `labels` | `{ badge, gotIt, learnMore, dot }` | translated | every text (`badge: ""` hides the badge) |
| `motion` | `pulse` · `none` · `false` · `(dot) => playback` | `pulse` | the pulse (an endless loop on the motion engine) |
| `class` | | | the dot's wrapper |

`beaconSeen(id)` and `resetBeacon(id)` read and forget the remembered state (a "Show tips again" setting).

## Accessibility

The dot is a real button (IconButton) named "New: Shared folders" (`labels.dot`), with `aria-haspopup="dialog"` and
`aria-expanded`; the tip is a non-modal dialog with the same name, focus moves into it (to "Got it") and Escape or an
outside press closes it and returns focus. When the dot goes away focus lands on what it sat on, never on the page.
The pulse is decoration: an endless loop on the motion engine, so reduced motion and "Stop all" leave the dot still
(`motion={false}` too); the colour and the dot still say "new".

## Composed of

Popover (the tip), IconButton (the dot), StatusDot (the dot's core), Badge ("New"), Button (Got it, Learn more),
Portal (the dot inside a `target`).
