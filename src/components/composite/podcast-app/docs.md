# PodcastApp

A whole podcast app over feeds you give: a library of shows (covers with a count of new episodes), a show page (cover,
author, categories, description, follow / support buttons and the episodes, each marked new, played or in progress with
a thin progress line; sort newest / oldest, filter all / unplayed / in progress, search), an episode page (show notes
rendered safely, where every "12:34" is a link that seeks; chapters with images; the transcript in TranscriptView;
people, support links and highlights), an up-next queue (Playlist) and a mini player (AudioPlayer "mini") that stays at
the bottom. Resume positions, played marks and the speed of each show are remembered. No service of ours: feeds come
from props, parsed by `march/av/podcast` or loaded by your `loadFeed`.

```tsx
import { PodcastApp } from "march/composite";
<PodcastApp feeds={["/media/podcast.xml"]} />
<PodcastApp feeds={$subs} onSubscribe={(f) => $subs = [...$subs, f.url]} onUnsubscribe={(f) => $subs = $subs.filter((u) => u !== f.url)}
  loadFeed={(url) => loadFeed(url, { proxy: (u) => "/feed-proxy?url=" + encodeURIComponent(u) })}
  download={(item) => <OfflineButton url={item.src} title={item.title} />} />
<PodcastApp feeds={[parsedFeed]} view={{ page: "show", feed: parsedFeed.url }} sorting={false} miniPlayer={{ theme: "cover" }} />
```

Feeds: `march/av/podcast` reads RSS 2.0 + iTunes, Atom and the Podcasting 2.0 namespace (chapters, transcripts, persons,
funding, season / episode, soundbites, alternate enclosures) with its own small XML reader. Most podcast hosts send no
CORS headers, so a browser cannot fetch their feeds directly: give `loadFeed` a proxy of yours.

Show notes: HTML goes through the sanitizer (`march/dom` `parseHtml`: allowlisted tags, checked links, never innerHTML),
plain text and Markdown through `markdownNodes`; http(s) links open in a new tab with `rel="noopener noreferrer
nofollow"`. `notesNodes(text, { onSeek })` is exported for your own pages.

Downloads are not ours: the `download` slot takes another module's control (march/managers/offline `OfflineButton`), on
each row, on the episode page and in the mini player.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `feeds` | `(PodcastFeed \| string)[]` / accessor | — | parsed feeds or feed URLs (loaded with `loadFeed`) |
| `loadFeed` | `(url) => Promise<PodcastFeed>` | march/av/podcast `loadFeed` | your loader (a CORS proxy, your API) |
| `player` | `MediaPlayer` | own | the app's player (not disposed with the component) |
| `virtual` | boolean | `false` | no `<audio>`: time runs by itself (previews, tests) |
| `view` | `PodcastView` | `{ page: "shows" }` | the page to start on: `shows`, `show` (`feed`), `episode` (`feed`, `episode`), `queue` |
| `onNavigate` | `(view) => void` | — | every page change |
| `addFeed` | boolean | with `onSubscribe` | a feed address field on the library page |
| `onSubscribe` / `onUnsubscribe` | `(feed) => void` | — | follow (address field) / unfollow (show page); you change `feeds` |
| `onPlay` | `(episode, feed) => void` | — | an episode started |
| `played` / `bind:played` | `string[]` | local storage | played episode ids |
| `storageKey` | string | `"av.podcast"` | where played marks and speeds are kept |
| `resume` | boolean / `ResumeOptions` | `true` | start each episode where it was left (march/av/playback) |
| `rememberSpeed` | boolean | `true` | the speed is kept per show |
| `newDays` | number | `7` | not started and this many days old or newer: "New" (`0` never) |
| `sort` / `filter` | `newest` `oldest` / `all` `unplayed` `started` | `newest` / `all` | the first sort and filter |
| `search`, `sorting`, `filtering` | boolean | `true` | the search box, the sort switch, the filter switch |
| `chapters`, `transcript`, `timestamps` | boolean | `true` | the chapters tab, the transcript tab, seek links in notes |
| `download` | node / `(item, episode) => node` | — | download / offline control per episode |
| `row` | `(state) => node` | — | your own episode row (`state`: feed, episode, item, progress(), played(), isNew(), current(), play(at?), open()) |
| `notes` | `(state) => node` | safe renderer | your own show notes |
| `miniPlayer` | `false` / AudioPlayer props | on | hide the mini player or pass props to it |
| `header` | `false` / node / `({ view, go, back }) => node` | the bar | the bar with back and Library / Up next |
| `motion` | `false` / `"none"` | on | pages slide in; reduced motion is respected |
| `animations` | `{ page?: false \| (el, dir) => void }` | slide | the page animation, replaced or off |
| `labels` | texts by key | translated | `region`, `library`, `upNext`, `back`, `noShows`, `feedUrl`, `follow`, `unfollow`, `episodes` ("{0} episodes"), `search`, `newest`, `oldest`, `all`, `unplayed`, `started`, `isNew`, `played`, `markPlayed`, `markUnplayed`, `play`, `resume`, `playNext`, `notes`, `chapters`, `transcript`, `people`, `support`, `highlights`, `loading`, `error`, `retry`, `noEpisodes`, `seekTo` ("Go to {0}"), `left` ("{0} left"), `hours`, `minutes`, `season`, `episode`, `queueEmpty`, `trailer`, `bonus` |
| `class` | class value | — | other attributes go to the root |

## Accessibility

A named region. Each page starts with a heading that takes focus after a page change (not on the first render). Episode
rows are buttons that open the episode, with separate named buttons for play / resume, play next and mark as played
(`aria-pressed`); new and played marks are text, not colour alone. Timestamps in notes are buttons named "Go to 12:34".
Library / Up next are tabs (the queue count is a badge); the episode page uses Tabs (arrow keys). The back button
mirrors in right-to-left layouts. Reduced motion stops the page slide.

## Composed of

AudioPlayer, Playlist, PlayButton, TranscriptView, Picture, Button, IconButton, Chip, Badge, ListRow, Avatar, Tabs,
SearchBox, Segmented, TextInput, Progress, Spinner, Empty.
