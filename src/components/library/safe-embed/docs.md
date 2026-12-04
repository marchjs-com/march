# SafeEmbed

A video from a video site, embedded without giving the visitor away. Step 1 loads nothing from the provider, not even
a thumbnail: a poster (a gradient card made from the video id with its title, length and where it is from, or your own
image), a short notice ("Playing loads content from YouTube; it may set cookies.") with the provider's privacy link,
and a Play button. Step 2, on a click, Enter or Space: the player frame is created on the provider's privacy host
(`www.youtube-nocookie.com`, `player.vimeo.com` with `dnt=1`), crossfades in and plays. When the page's CSP does not
allow the frame, a "Watch on …" link to the video's page takes its place.

```tsx
import { SafeEmbed } from "march/library";
<SafeEmbed url="https://www.youtube.com/watch?v=aqz-KE-bpKQ" title="Big Buck Bunny" duration={635} />
<SafeEmbed url="https://vimeo.com/1084537" title="Big Buck Bunny" consent="remember" thumbnail="provider" />
```

Links read by `parseEmbed` (`march/media-lib/embed`): `youtube.com/watch?v=`, `youtu.be/`, `/shorts/` (shown 9:16),
`/embed/`, `/live/`, `/playlist?list=`, `m.` and `music.` hosts, `t=1m30s`, `start=`, `#t=`; `vimeo.com/123`,
`vimeo.com/123/<hash>`, `player.vimeo.com/video/123?h=<hash>`, channel / group / album / showcase links. Ids are checked
strictly; anything else shows "This link is not a video that can be shown here".

## The CSP lines an app adds

The frame's address always starts with the provider's fixed origin. Allow those in `frame-src` (and the thumbnail host
in `img-src` if you use `thumbnail="provider"`):

```
frame-src https://www.youtube-nocookie.com https://player.vimeo.com;
img-src   https://i.ytimg.com;                       /* only with thumbnail="provider" */
```

`EMBED_ORIGINS` holds the first line's origins; `embedOrigins(true)` adds the registered providers' and the plain
`https://www.youtube.com` (needed only with `privacy={false}`). Without these lines the browser blocks the frame and
SafeEmbed shows the "Watch on …" link.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `url` | string | — | the video link |
| `title` | string | "Video" | poster, the button's name, the frame's `title` |
| `duration` | number (s) | — | shown on the generated poster |
| `poster` | URL / `{ src, alt… }` / node / `false` | generated card | `false`: a plain dark surface |
| `thumbnail` | `"provider"` / `false` | `false` | the provider's still image, loaded only once third-party content is allowed |
| `aspect` | number | 16/9 (shorts 9/16) | 4/3, 1… |
| `start` | number (s) | the link's `t` | |
| `autoplay` | boolean | `true` | plays once the player loads after the click |
| `consent` | `"ask"` / `"remember"` / `"always"` | `"ask"` | see below |
| `notice` | string / node / `false` | built-in text | |
| `privacyHref` | string / `false` | provider's privacy page | |
| `fallback` | `"frame"` / `"link"` | `"frame"` | `"link"`: open the video on the provider's site in a new tab |
| `privacy` | boolean | `true` | `false`: the provider's normal host |
| `captions`, `lang`, `muted`, `loop` | | | player options |
| `labels` | `{ play, notice, privacy, remember, open, blocked, loading, invalid, untitled }` | — | `play` may be `(title, provider) => string`, `notice` / `remember` / `open` `(provider) => string` |
| `motion` | `false` / `"none"` / `{ hover, breathe, swap }` | on | each animation: a function replaces it, `false` turns it off |
| `class` | class value | — | on the root (`m-embed`) |
| `onActivate` | `(how: "frame" \| "link", info) => void` | — | |
| `onLoad` | `(frame) => void` | — | the player frame has loaded |

Consent (`march/managers/consent`, category `thirdParty`, or `thirdParty.youtube` / `thirdParty.vimeo` when the app
configured such a category): `"ask"` shows the notice every time and stores nothing (the click is the consent for that
one video); `"remember"` adds an "Always allow YouTube" box: checked at Play, it saves the category in the consent
manager and the notice no longer shows; `"always"` means the app already has the consent (no notice, the provider
thumbnail may load). In every mode the player itself only loads after a click.

Motion: `hover` (the poster scales up a little and a shine sweeps over it), `breathe` (the Play button breathes while it
waits), `swap` (poster → player crossfade). Each is `(el, { on }) => Played` (`swap`: `(poster, player) => Played`).

```tsx
<SafeEmbed url={link} poster={false} notice={false} motion={{ breathe: false }} labels={{ open: (p) => `Open on ${p}` }} fallback="link" />
```

Other providers: `registerEmbedProvider({ id, label, origin, match(url), embedUrl(info, opts), pageUrl?, privacy?,
thumbnail? })` (the address must stay on `origin`; the built-in ids cannot be replaced).

## Accessibility

The root is a region named by the title. The Play button's name says what happens: "Play video: Big Buck Bunny, loads
from YouTube", and it is described by the notice; Enter and Space play. While the player loads the region is
`aria-busy` and a labelled spinner shows; once loaded, focus moves into the frame (titled with the video's title).
Messages (blocked, not a video) are status messages. With reduced motion (or `motion={false}`) nothing moves.

## Composed of

IconButton (Play), Button (Watch on …), Checkbox (remember), Picture (image posters and the provider thumbnail),
Spinner (loading); `march/media-lib/embed` for the links and `march/managers/consent` for the choice.
