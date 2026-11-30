`autoHideHeaderFeature` is the built-in layout feature behind `features={{ autoHideHeader: … }}`: the sticky header
slides up out of view while the reader scrolls down, and slides back as soon as they scroll up. On a phone this gives
the content the full screen height while reading, yet the navigation is one small upward swipe away. It is off by
default.

## When to use

- Reading-heavy pages on small screens (articles, feeds) under a Layout with a `header`.
- Not when the header holds something the user must always see (a timer, a cart total), and not in apps whose
  content scrolls inside inner panels instead of the page (the header only follows the page's scroll).

## How it works

The feature needs the layout's `header` region; with no header it does nothing. It follows the
page's own scroll (the window or document); scrolling a box inside the page does not count. On each
event it compares the scroll position with the previous one: past `after` pixels and moving down, it sets
`data-hidden` on the header (CSS moves it up with `translateY(-100%)`); moving up, or above `after`, removes it. While
focus is inside the header (a search field, an open menu) it never hides. With reduced motion the header still hides
and shows, without the slide. Stopping the feature removes the listener and shows the header again.

## Options

- `after` — pixels that must be scrolled before the header may hide. Default `120`.

## Example

```tsx
import { Layout } from "march/ui";
import { Outlet } from "march/router";
import { TopBar } from "./top-bar";

// A news site: more room for the article on phones; the bar returns on the way up.
export const NewsLayout = () =>
  <Layout header={<TopBar />} features={{ autoHideHeader: { after: 200 }, readingProgress: true }}>
    <Outlet />
  </Layout>;
```

## Common mistakes

- Turning it on in a Layout without `header`: nothing happens.
- Using it in a screen where the content scrolls inside a panel and not the page: the header never hides, because only
  the page's scroll is followed. Scrolling a small box (a long code block, a list) inside a scrolling page is ignored.
- Styling the header with your own `transform`: the hide rule sets `transform` too; wrap your content instead.
