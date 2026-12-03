`feedKey(feed)` returns the stable key of a podcast feed: its URL, or, when it has none, its `guid`, or else its title. `PodcastApp` uses it to remember subscriptions, resume positions, played marks and the speed of each show.

## When to use

- Your own storage for something per show: favourites, notes, download state.
- Keeping your list of subscriptions (`feeds` and `onSubscribe` of `PodcastApp`) in step with what the app saves.
- Not an identifier of an episode: use the episode's `guid` or `src`.

## Parameters

- `feed`: a `PodcastFeed` (`url?`, `guid?`, `title`).

## Returns

A string: `feed.url` if it is non-empty, else `feed.guid`, else `feed.title`. The result is not normalised, so the same feed fetched from two different URLs gets two keys.

## Example

```tsx
import { feedKey } from "march/player";

feedKey({ title: "Gece Yarısı", url: "https://example.com/feed.xml" }); // "https://example.com/feed.xml"
feedKey({ title: "Gece Yarısı", guid: "abc-123" }); // "abc-123"
feedKey({ title: "Gece Yarısı" }); // "Gece Yarısı"

const favourites = new Set<string>();
const toggle = (feed: Parameters<typeof feedKey>[0]) => {
  const k = feedKey(feed);
  favourites.has(k) ? favourites.delete(k) : favourites.add(k);
};
```

## Common mistakes

- Using the title as the key when a URL exists: titles change; `feedKey` already prefers the URL.
- Comparing keys of a feed given as `"/podcast.xml"` and as the absolute URL: they differ. Pick one form for your own storage.
