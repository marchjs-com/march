`Pricing` shows your plans side by side as cards, with a Monthly / Yearly switch above them. Each card has a name, a
description, a price, a call-to-action button and a feature list with ticks. When the person flips the switch every
price rolls to its new amount like an odometer, so the change is noticed instead of just replaced. The featured plan is
lifted and gets a glowing brand border and an optional badge.

## When to use

- The pricing section of a product or SaaS site: **Pricing** inside a **SiteSection**.
- A plain list of facts with no billing period: use **FeatureGrid** or **HonestCompare** instead.
- One headline number: **StatsBand** or a **Counter**.

## How it works

`Pricing` runs once and builds the cards; only the prices, the "billed …" lines and the switch are live.

- **Period.** Without `setPeriod` the component keeps the period itself (starting at `period` or `"monthly"`). With
  `setPeriod` it is controlled: the component shows whatever `period` says and calls `setPeriod(next)` when the switch
  changes, so you can store it (`bind:period` does both). `setPeriod` without `period` is only a callback: it is told of
  every change, and the period stays the component's own.
- **Price.** A plan's `price` is `{ monthly, yearly }` (the yearly number is the **monthly equivalent**, e.g. 24 for a
  plan billed 288 a year), a single number for both periods, or `null` for "Custom". A plan whose two prices are both
  missing shows the "Custom" text instead of an amount.
- **Number effect.** `priceEffect` `"roll"` (default) uses the Counter's odometer, `"count"` counts up/down, `"none"`
  writes plain text. Money is formatted with `Intl.NumberFormat` in the active locale, without decimals.
- **Entrance.** The cards enter with `Reveal` (rise, one after another); `reveal={false}` turns it off.
- On phones the cards stack and the featured plan comes first. Cards are equal height.

## Props

- `plans` — array of `{ name, description?, price, features?, cta?, featured?, badge? }`. `features` items are a node /
  string (included) or `{ label, included?, hint? }`; `included: false` draws a dash and adds a screen-reader "not
  included". `cta` is a `SectionAction` (`{ label, href?, onClick?, variant?, icon?, iconEnd? }`); it is primary on the
  featured plan and secondary on the others. `badge` is shown only on the featured plan.
- `period` — `"monthly"` (default) or `"yearly"`; an accessor works too.
- `setPeriod` — `(p) => void`; called on every change. Together with `period` it makes the period controlled; without
  `period` it is just a callback.
- `toggle` — `false` hides the switch (one period only).
- `currency` — ISO code, default `"EUR"`.
- `saving` — a text or node next to "Yearly" (for example "2 months free"); it lights up while yearly is chosen.
- `featureIcon` — `true` (default) tick or dash, `false` none, or `(included) => node` for your own mark.
- `featureColor` — theme colour of the ticks (default success).
- `per` — `false` hides the "/ month" and "billed yearly" lines.
- `priceEffect` — `"roll"` · `"count"` · `"none"`.
- `reveal` — Reveal options or `false`.
- `labels` — `monthly`, `yearly`, `perMonth`, `billedMonthly`, `billedYearly`, `custom`, `billingPeriod` (accessible
  name of the switch), `notIncluded`; each defaults to a translated text.
- `class` — extra class on the root `.m-pricing`.

## Example

```tsx
import { Pricing } from "march/landing";
import { SiteSection } from "march/landing";

function PricingSection() {
  let $period: "monthly" | "yearly" = "monthly";
  return <SiteSection id="pricing" eyebrow="Pricing" title="Simple plans" lead="Change or cancel any time.">
    <Pricing
      period={$period}
      setPeriod={(p) => { $period = p; }}
      saving="2 months free"
      plans={[
        { name: "Free", price: 0, features: ["1 project", { label: "Custom domain", included: false }], cta: { label: "Start free", href: "/signup" } },
        { name: "Pro", featured: true, badge: "Popular", price: { monthly: 29, yearly: 24 },
          features: ["Unlimited projects", { label: "Priority support", hint: "24 h" }], cta: { label: "Go Pro", href: "/signup?plan=pro" } },
        { name: "Enterprise", price: null, description: "For large teams", cta: { label: "Contact sales", href: "/contact" } },
      ]}
    />
  </SiteSection>;
}
```

## Accessibility and keyboard

The switch is a Segmented control with the accessible name "Billing period" (`labels.billingPeriod`);
it is operable with the keyboard. Each plan is an `<article>` with an `<h3>` name. A feature that is not included reads
"(not included)" to screen readers. The feature marks are decorative. Number changes respect reduced motion.

## Common mistakes

- Putting the yearly **total** in `yearly`: the number is the monthly equivalent; the "billed yearly" line explains it.
- Passing `period` without `setPeriod` and expecting the switch to change it: then the switch keeps its own state; use
  `setPeriod` (or `bind:period`) when you need to read the choice.
- Forgetting `featured: true` and expecting the badge: `badge` shows only on the featured plan.
- `price: 0` shows "€0", not "Custom"; use `null` for "Contact us".
