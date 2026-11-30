`Pricing`, planlarını yan yana kartlar olarak gösterir; üstünde Aylık / Yıllık düğmesi bulunur. Her kartta plan adı,
açıklama, fiyat, eylem düğmesi ve tikli bir özellik listesi vardır. Kullanıcı düğmeyi çevirince her fiyat kilometre
sayacı gibi yeni tutara döner; değişim fark edilir, sessizce yer değiştirmez. Öne çıkan plan yukarı kalkar, parlayan
marka kenarlığı ve isteğe bağlı bir rozet alır.

## Ne zaman kullanılır

- Ürün ya da SaaS sitesinin fiyat bölümü: **SiteSection** içinde **Pricing**.
- Fatura dönemi olmayan düz bir özellik listesi: **FeatureGrid** ya da **HonestCompare**.
- Tek bir çarpıcı rakam: **StatsBand** ya da **Counter**.

## Nasıl çalışır

`Pricing` bir kez çalışır ve kartları kurar; yalnız fiyatlar, "billed …" satırları ve düğme canlıdır.

- **Dönem.** `setPeriod` yoksa dönemi bileşen kendisi tutar (`period` ya da `"monthly"` ile başlar). `setPeriod` varsa
  denetimlidir: bileşen `period`'un söylediğini gösterir, düğme değişince `setPeriod(yeni)` çağırır; böylece seçimi
  saklayabilirsin (`bind:period` ikisini birden yapar). `period` olmadan verilen `setPeriod` yalnız bir geri çağrıdır: her
  değişikliği haber alır, dönem bileşenin kendisinde kalır.
- **Fiyat.** Planın `price` değeri `{ monthly, yearly }` (yıllık sayı **aylık karşılıktır**; yılda 288 ödenen plan için
  24), her iki dönem için tek bir sayı ya da "Custom" için `null` olabilir. İki fiyatı da olmayan plan tutar yerine
  "Custom" yazar.
- **Sayı efekti.** `priceEffect`: `"roll"` (varsayılan) Counter'ın kilometre sayacını, `"count"` yukarı/aşağı saymayı,
  `"none"` düz metni kullanır. Para, geçerli dilde `Intl.NumberFormat` ile ondalıksız biçimlenir.
- **Giriş.** Kartlar `Reveal` ile girer (yükselir, art arda); `reveal={false}` kapatır.
- Telefonda kartlar alt alta dizilir ve öne çıkan plan en üste gelir. Kartlar eşit yüksekliktedir.

## Prop'lar

- `plans` — `{ name, description?, price, features?, cta?, featured?, badge? }` dizisi. `features` öğesi bir
  düğüm / metin (dahil) ya da `{ label, included?, hint? }` olur; `included: false` çizgi çizer ve ekran okuyucuya "not
  included" ekler. `cta` bir `SectionAction`'dır (`{ label, href?, onClick?, variant?, icon?, iconEnd? }`); öne çıkan
  planda primary, diğerlerinde secondary olur. `badge` yalnız öne çıkan planda görünür.
- `period` — `"monthly"` (varsayılan) ya da `"yearly"`; erişimci de verilebilir.
- `setPeriod` — `(p) => void`; her değişiklikte çağrılır. `period` ile birlikte dönemi denetimli yapar; `period` olmadan
  yalnız bir geri çağrıdır.
- `toggle` — `false` düğmeyi gizler (tek dönem).
- `currency` — ISO kodu, varsayılan `"EUR"`.
- `saving` — "Yearly" yanındaki metin ya da düğüm (örneğin "2 ay bedava"); yıllık seçilince parlar.
- `featureIcon` — `true` (varsayılan) tik ya da çizgi, `false` hiç, `(included) => node` kendi işaretin.
- `featureColor` — tiklerin tema rengi (varsayılan success).
- `per` — `false` "/ month" ve "billed yearly" satırlarını gizler.
- `priceEffect` — `"roll"` · `"count"` · `"none"`.
- `reveal` — Reveal seçenekleri ya da `false`.
- `labels` — `monthly`, `yearly`, `perMonth`, `billedMonthly`, `billedYearly`, `custom`, `billingPeriod` (düğmenin
  erişilebilir adı), `notIncluded`; her biri varsayılan olarak çevrilmiş metindir.
- `class` — kök `.m-pricing` üzerine ek sınıf.

## Örnek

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

## Erişilebilirlik ve klavye

Düğme, erişilebilir adı "Billing period" (`labels.billingPeriod`) olan bir Segmented denetimdir;
klavyeyle kullanılır. Her plan `<h3>` adlı bir `<article>`'dır. Dahil olmayan özellik ekran okuyucuya "(not included)"
diye okunur. Özellik işaretleri dekoratiftir. Sayı geçişleri azaltılmış harekete uyar.

## Sık yapılan hatalar

- `yearly` alanına yıllık **toplamı** yazmak: sayı aylık karşılıktır; "billed yearly" satırı bunu açıklar.
- `period` verip `setPeriod` vermemek ve düğmenin onu değiştirmesini beklemek: düğme kendi durumunu tutar; seçimi
  okumak istiyorsan `setPeriod` (ya da `bind:period`) kullan.
- `featured: true` yazmadan rozet beklemek: `badge` yalnız öne çıkan planda görünür.
- `price: 0` "€0" gösterir, "Custom" değil; "Bize ulaşın" için `null` kullan.
