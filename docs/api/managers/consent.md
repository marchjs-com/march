`consent` is the app's memory of what the visitor agreed to. Cookie and data laws (GDPR in Europe, KVKK in Turkey) say
that optional things such as analytics, advertising or embedded third-party content must stay off until the person says
yes, and that they can take it back. `consent` stores that decision (which categories, which policy version, when, and
how), tells the rest of your code about it as signals and events, and gives you gates that keep code from running
until the category is granted. It holds the state only; the banner and the preferences panel are in
`march/managers/consent/ui` (`ConsentBanner`, `ConsentGate`).

## When to use

- Before sending analytics, starting a tracker, shipping logs or loading a map or video embed: check or gate on a
  category.
- To show or hide a piece of markup depending on consent: the `consent:` attribute.
- To change categories, the policy version or the storage place: `configureConsent(...)`.
- The legal text and the choice of categories belong to you and your lawyer; March gives the frame.

## How it works

`consent` is one object that forwards to an app-wide manager created on first use. The stored record is
`{ version, date, choices, method }`. It counts as "undecided" when it is missing, when its `version` differs from the
configured one (so a new policy asks everyone again), or when it is older than `maxAgeDays`. The record is kept in
`localStorage` and follows changes made in other tabs.

Categories are `necessary` (always on), `preferences`, `analytics`, `marketing` and `thirdParty`; you can define your own.
Reading is reactive: `consent.has("analytics")` inside an effect or a binding re-runs when the answer changes, and only
when that category flips. An unknown category is treated as not granted (and warns in development).

## Methods

- `has(category)` — is it granted? Reactive. Required categories are always `true`.
- `decided()` — has the person decided for the current version? Reactive. Use it to show the banner.
- `record()`, `choices()`, `categories()`, `policyHref()` — the valid record or `null`, the state of every category,
  the category list and the policy link.
- `acceptAll()`, `rejectAll()`, `save(choices)` — store a decision and return the record. Required categories stay
  on; categories missing from `save()` are refused.
- `withdraw()` — remove the record: optional categories go off and the banner shows again.
- `on(category | "change", fn)` — call `fn(granted, record)` when that category changes (`"change"`: on every
  decision). Returns `off`; removed with the owner.
- `gate(category, fn)` — a function that runs `fn` only while the category is granted, otherwise returns `undefined`.
- `whenGranted(category, start)` — run `start` now or as soon as it is granted; the cleanup it returns runs when
  consent is taken back.
- `granted(category)` — a promise that resolves once the category is granted.

## Example

```tsx
import { consent, configureConsent } from "march/managers";

configureConsent({ version: "2026-11", policyHref: "/privacy" });

const track = consent.gate("analytics", (name: string) => analytics.send(name)); // does nothing until agreed
consent.whenGranted("thirdParty", () => {
  const map = loadMap();
  return () => map.destroy(); // runs when the person withdraws
});

<section>
  <p consent:analytics={false}>Analytics is off.</p>
  <div consent:thirdParty>{mapEmbed}</div>
</section>;
```

## Common mistakes

- Sending an event before checking: wrap it in `gate()` or test `has()`.
- Forgetting to bump `version` after a policy change: old records stay valid.
- Reading `has()` once at start-up instead of inside an effect: the page does not react to later decisions.
