`PodcastApp` is a whole podcast app over feeds you give: a library of shows (covers with a count of new episodes), a show page (cover, author, categories, description, follow and support buttons and the episodes), an episode page, an up-next queue and a mini player that stays at the bottom. No service of ours is involved: feeds come from your props.

## When to use

- A podcast section or a complete listening app, with resume, played marks, search and a transcript.
- A demo of everything the media components do together.
- For one player only, use `AudioPlayer`; for a list only, `Playlist`.

## How it works

Give it `feeds` (urls, parsed by `march/av/podcast`, or ready feed objects), or your own `loadFeed`. The show page marks each episode new, played or in progress with a thin progress line, sorts (newest or oldest), filters (all, unplayed, in progress) and searches. The episode page renders show notes safely (`notesNodes()`, so every `12:34` is a link that seeks), shows chapters with images, the transcript in `TranscriptView`, people, support links and highlights. The queue is a `Playlist`; the mini player is `AudioPlayer` with `variant="mini"`. Resume positions, played marks, subscriptions and the speed of each show are remembered under `storageKey`, with `feedKey()` as the key of a show. `onSubscribe` lets you keep your own subscription list; `download` can render a button per episode.

## Props

- `feeds`: The shows: parsed feeds (march/av/podcast `parseFeed`) or feed URLs (loaded with `loadFeed`).
- `loadFeed`: Loads a feed URL (default march/av/podcast `loadFeed`; give one with a CORS proxy or your API).
- `player`: An existing MediaPlayer (the app's own; not disposed with the component).
- `virtual`: No <audio> element: time runs by itself (previews, tests).
- `view`: The view to start on (`{ page: "show", feed: url }`…).
- `onNavigate`: Called on every navigation.
- `addFeed`: A feed address field on the library page; its feed goes to `onSubscribe` (default: shown when onSubscribe is given).
- `onSubscribe`: Follow a show (the address field). Add it to `feeds` yourself.
- `onUnsubscribe`: Unfollow (the button on a show page; shown when given). Remove it from `feeds` yourself.
- `onPlay`: An episode started.
- `played`: Played episode ids (`bind:played`; default kept in local storage under `storageKey`).
- `setPlayed`: Writes played back (set by `bind:played`).
- `storageKey`: Local storage key of played marks and speeds (default "av.podcast").
- `resume`: Start each episode where it was left (default true), or its options.
- `rememberSpeed`: Remember the speed per show (default true).
- `newDays`: Episodes this many days old or newer, not started, are "New" (default 7; 0 = never).
- `sort`: First sort of episode lists (default "newest").
- `filter`: First filter (default "all").
- `search`: The episode search box (default true).
- `sorting`: The sort switch (default true).
- `filtering`: The filter switch (default true).
- `transcript`: The transcript tab (default true, when the episode has a timed transcript).
- `chapters`: The chapters tab (default true, when the episode has chapters).
- `timestamps`: Turn "12:34" in show notes into seek links (default true).
- `download`: Download / offline control per episode (another module's OfflineButton): a node or `(item, episode) => node`.
- `row`: Your own episode row: `(state) => node`.
- `notes`: Your own show notes: `(state) => node` (default: the safe HTML / Markdown renderer).
- `miniPlayer`: The mini player: false hides it, or AudioPlayer props to merge.
- `header`: The header bar: false hides it, a node replaces it.
- `motion`: Motion: false (or reduced motion) keeps pages still.
- `animations`: Named animations: `page` (a page enters; `(el, dir) => void`), false turns it off.
- `labels`: Own texts.
- `class`: Extra classes on the root.

## Example

```tsx
import { PodcastApp } from "march/player";

// feeds by url: parsed in the browser
export const Basic = () => <PodcastApp feeds={["/media/podcast.xml"]} />;

// your own subscription list and a download button per episode
let $subs = ["/media/podcast.xml"];
export const Mine = () => (
  <PodcastApp
    feeds={() => $subs}
    onSubscribe={(f) => ($subs = [...$subs, f.url])}
    download={(item) => <a href={item.src} download>Download</a>}
  />
);
```

## Common mistakes

- Using feeds from other sites without CORS: the browser blocks them; load them through your server with `loadFeed`.
- Changing `storageKey` between releases: saved positions and played marks are then lost.
- Expecting it to host or download audio: it plays the enclosure urls from the feeds.
