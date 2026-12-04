# LinkPreview

A link unfurled into a card, as chats and posts show a pasted link: the site, the title, a description and an image.
The data is given (`data`) or comes from your hook (`unfurl`, where your server reads the page): March fetches nothing
by default, so a page's CSP and privacy stay yours. While it loads a skeleton keeps the card's shape; without data
the card still shows the address.

```tsx
import { LinkPreview } from "march/text";

<LinkPreview url="https://marchjs.com" data={{ title: "MarchJS", description: "Fast, small, accessible.", image: "/og.png", siteName: "MarchJS" }} />

const unfurl = (url, { signal }) => fetch(`/api/unfurl?u=${encodeURIComponent(url)}`, { signal }).then((r) => r.json());
<LinkPreview url={$pasted} unfurl={unfurl} variant="row" onRemove={() => $pasted = ""} />
```

The whole card is one link, only for `http:` / `https:` addresses (anything else is shown as text), opened in a new tab
with `noopener noreferrer`. `safeHttpUrl(u)` is the check.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `url` | `string` / accessor | | the link |
| `data` | `{ title, description, image, siteName, favicon, url }` | | wins over `unfurl` |
| `unfurl` | `(url, { signal }) => Promise<data>` | | your hook; a new url aborts the old call |
| `variant` | `card` · `row` · `compact` | `card` | image on top, at the side, or one line |
| `image` | `boolean` | `true` | show the image |
| `newTab` | `boolean` | `true` | |
| `onRemove` | `() => void` | | shows a remove button |
| `onOpen` | `(url) => void` | | |
| `labels` | `{ remove, loading, newTab }` | translated | every text |
| `motion` | `boolean` | `true` | `false`: no fade when data arrives |
| `class` | | | |

## Accessibility

The card is a single link whose name is the title (with a hidden "opens in a new tab"); the image is decorative
(`alt=""`). Loading sets `aria-busy` and the skeleton says "Loading preview". The remove button is a separate,
named button beside the link. Long titles and descriptions stop at two lines.

## Composed of

Picture (image, favicon), Skeleton (loading), IconButton (remove).
