`consentFeature` is the built-in layout feature behind `features={{ consent: … }}`: it puts the cookie and storage
consent banner on every page of the layout. The banner asks the visitor once (Reject, Customize, Accept), and the
decision is stored and enforced by March's consent manager; the feature only takes care of showing the banner in the
right place, loading it lazily and removing it with the layout. It is off by default.

## When to use

- A public site or app that stores non-essential data (analytics, marketing, third-party embeds) and must ask first:
  turn it on in the root layout.
- A single page that must show the banner inline, in the page flow (a privacy settings page, a demo): render
  `<ConsentBanner inline />` there instead.

## How it works

When the feature starts it adds a host at the end of `<body>` and, after the first paint, loads `ConsentBanner` in its
own chunk and renders it there with the options as its props. The banner decides for itself whether to show: it is
visible while the consent manager has no valid decision for the current policy version, and closes when the visitor
chooses (Customize opens the preferences panel, a dialog on wide screens and a bottom drawer on phones). Configure the
categories, the policy version and the policy link with the consent manager (`configureConsent`), not here.

## Options

The options are the banner's props; every text is optional and falls back to the built-in, translated text:

- `title` — the heading. Default "Cookies and privacy".
- `text` — the body text: your own legal wording.
- `policyLabel` — the text of the policy link (shown when the consent manager has a `policyHref`).
- `labels` — texts of the buttons and of the preferences panel (`reject`, `customize`, `accept`, `save`, …).
- `customize` — `false` hides the Customize button. Reject and Accept always stay.
- `always` — show even when a decision is stored (for demos).

Each text may be a string or a function returning one.

## Example

```tsx
import { Layout } from "march/ui";
import { Outlet } from "march/router";

export const SiteLayout = () =>
  <Layout features={{
    consent: {
      title: "Your privacy",
      text: "We use cookies to run the site and, if you agree, to measure visits.",
      labels: { reject: "Only necessary", accept: "Allow all" },
    },
  }}>
    <Outlet />
  </Layout>;
```

## Common mistakes

- Expecting the banner to block scripts by itself: it only records the choice. Check the consent manager (or wrap
  embeds in `ConsentGate`) before loading anything that needs consent.
- Also rendering `<ConsentBanner />` in the app while the feature is on: two banners can appear.
