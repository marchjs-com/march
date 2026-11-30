`configureConsent` sets up the consent manager: the cookie and privacy consent the person gives (analytics, marketing,
third-party content…). You call it once at startup to say which categories exist, which policy version the app is on,
where the decision is stored and when it expires. The options are merged into the current ones.

## When to use

- Before you show the consent banner or gate any tracking: define the categories and the version.
- When your privacy policy changes: raise `version`; everybody who agreed to the old text is asked again.
- Legal texts stay yours: March gives the frame (categories, record, gates, UI), not the wording of your policy.

## Parameters

`configureConsent(config: Partial<ConsentConfig>)`:

- `version` (`string`, default `"1"`): the policy version. A stored record with a different version counts as
  undecided, so the banner shows again.
- `categories` (`CategoryInfo[]`, default `DEFAULT_CATEGORIES`): `{ id, title, description, required? }`. The defaults are
  `necessary` (required, always on), `preferences`, `analytics`, `marketing`, `thirdParty`. Add your own ids; `title` and
  `description` are English source text that the UI translates. It replaces the whole list.
- `storageKey` (`string`, default `"m.consent"`): where the record is kept.
- `storage` (`{ getItem, setItem, removeItem } | null`, default `localStorage`): `null` keeps the record in memory only,
  so the person is asked again on every load.
- `maxAgeDays` (number, default `365`): a record older than this counts as undecided.
- `policyHref` (`string | null`, default `null`): link to your privacy or cookie policy, shown by the UI.

## How it works

It calls `consentManager.configure`: options are merged and a live instance is disposed, so the next use builds a new one
with the new options and re-reads the stored record (which is kept in storage, so the person's decision survives). The
record stores the version, an ISO date, the choice for every category and how they decided (`"all"`, `"none"`,
`"custom"`).

## Example

```ts
import { configureConsent, DEFAULT_CATEGORIES, consent } from "march/managers";

configureConsent({
  version: "2026-11",                 // changed the policy: ask everyone again
  maxAgeDays: 180,
  policyHref: "/privacy",
  categories: [
    ...DEFAULT_CATEGORIES,
    { id: "research", title: "Product research", description: "Short surveys that help us improve the product." },
  ],
});

consent.has("analytics");             // false until the person agrees
```

## Common mistakes

- Passing only your extra category to `categories`: the defaults (including `necessary`) are gone. Spread
  `DEFAULT_CATEGORIES`.
- Forgetting to change `version` after a policy change: old consent stays valid.
- Configuring after gates have started: they are rebuilt, so call it before using `consent`.
