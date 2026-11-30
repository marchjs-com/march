`ConsentGate` keeps a piece of content hidden until the person has allowed a consent category, and meanwhile shows a
small placeholder that can grant the permission on the spot. It is made for third-party embeds (a map, a video, a
social widget) that set their own cookies: before consent they are never created, so nothing is loaded from the
other provider.

## When to use

- An embed or widget from another provider that needs a category such as `"thirdParty"`: **ConsentGate** around it.
- Code (not UI) that must run only with consent, such as analytics: `consent.whenGranted(...)` or `consent.gate(fn)`.
- Asking for consent in general: **ConsentBanner**. The gate complements it for content that people may only want later.

## How it works

`ConsentGate` reads `consent.has(category)`, which is reactive. While the category is granted, it renders `children`;
otherwise it renders a placeholder, a small card with a sentence and two buttons:

- **Allow** saves the current choices with this category turned on (`consent.save({ ...choices, [category]: true })`);
  other categories keep their state. The gate switches to the content at once, with no page reload.
- **Preferences** opens the full preferences panel (`openConsentPreferences`). Hide it with `preferences={false}`.

Because the check is reactive, withdrawing consent later (`consent.withdraw()`) swaps the content back for the placeholder
and the children are removed again. `children` are only built while the gate is open. The category must exist in the
manager (the built-ins are `necessary`, `preferences`, `analytics`, `marketing`, `thirdParty`); for an unknown id
`consent.has` is false and the content would never show.

## Props

- `category` — required: the consent category id the content needs.
- `children` — what to show once allowed.
- `label` — the placeholder sentence (text or function). The default says that the content comes from another provider and
  stays off until allowed.
- `labels` — texts for the `allow` and `preferences` buttons and for the panel it opens (the same `ConsentLabels` as
  the banner).
- `preferences` — show the Preferences button (default true).
- `class` — on the placeholder.

## Example

```tsx
import { ConsentGate } from "march/managers/consent/ui";

function Contact() {
  return <section>
    <h2>Find us</h2>
    {/* the map iframe is not created, and nothing is requested from the provider, until "thirdParty" is allowed */}
    <ConsentGate category="thirdParty" label="The map is provided by another service and stays off until you allow it.">
      <iframe src="https://maps.example.com/embed?q=Izmir" title="Map" loading="lazy" />
    </ConsentGate>
  </section>;
}
```

## Accessibility and keyboard

The placeholder is a `note` (a static, supplementary region) with real buttons; Tab reaches Allow and Preferences. When the
content appears, focus is not moved; give embeds their own accessible `title`.

## Common mistakes

- Putting the embed outside the gate and hiding it with CSS: the request to the provider still happens. Only children
  inside the gate are created conditionally.
- Using a category that was never registered with `configureConsent({ categories })`.
- Expecting "Allow" to accept everything: it grants only `category` and leaves the rest as they were.
