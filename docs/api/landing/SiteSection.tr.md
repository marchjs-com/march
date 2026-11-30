`SiteSection`, bir web sitesi bloğunun çerçevesidir. Bir landing sayfası bölümlerin yığınıdır (özellikler, fiyat, SSS,
eylem çağrısı) ve her birinin aynı şeylere ihtiyacı vardır: içerik genişliği, dikey nefes boşluğu, bir arka plan tonu ve
çoğunlukla bir başlık grubu. `SiteSection` tam olarak bunu yapar, fazlasını değil: bir `<section>` çizer, üstüne isteğe
bağlı başlık grubunu (eyebrow, title, lead), altına içeriğini koyar. Başlık grubu küçük bir Reveal animasyonuyla girer.

## Ne zaman kullanılır

- Standart ritim ve başlık isteyen her sayfa bloğu: **SiteSection** ile sar.
- Yalnız başlık grubu, yerleşimini senin kontrol ettiğin yerde: **SectionHead**.
- Büyük başlıklı ve medyalı ilk ekran: **Hero**.
- Bölüm içindeki kart ya da panel: **Card**.

## Nasıl çalışır

`<section class="m-ss m-ss-<ton> m-ss-w-<genişlik> m-ss-s-<boşluk>">` ve seçilen genişlikte ortalanmış bir iç kutu
(`.m-ss-inner`) çizer. `title`, `eyebrow` ya da `lead`'den biri verilirse `children`'ın üstüne bir `SectionHead` eklenir.

- **Başlık ve etiketleme.** `title` varsa bölüm, başlık için üretilmiş bir id ve ona işaret eden `aria-labelledby` alır;
  yardımcı teknoloji bölümü adıyla duyurur. Başlık düzeyi `level`'dır (1, 2 ya da 3; varsayılan 2): belge anahattına göre
  seç.
- **Ton.** `plain` (varsayılan) arka plansız; `muted` biraz farklı bir yüzey; `inverse` kendi yazı renkleriyle ters çevrilmiş;
  `brand` vurgunun soluk tonu. Inverse bölümde yazı renkleri otomatik değişir.
- **Genişlik.** İçerik en çok `narrow` 46 rem, `default` 72 rem, `wide` 84 rem ya da `full` (kenardan kenara) olur. Arka
  plan her zaman tam genişliği kaplar.
- **Boşluk.** Dikey iç boşluk: `none`, `sm`, `md` (varsayılan) ya da `lg`.
- **Giriş.** Başlık grubu Reveal ile girer (yükselir, art arda). `reveal={false}` durağan gösterir; efekti değiştirmek
  için Reveal seçenekleri ver.
- Diğer her prop (`id`, `style`, `data-*`, `aria-*`) `<section>`'a yazılır; `class` ona eklenir. `tone`, `width` ve
  `space` sınıf işlevine bir kez okunur; dinamik olan her şey için `class` ver.

## Prop'lar

- `eyebrow`, `title`, `lead` — başlık grubu (metin ya da erişimci).
- `align` — `"center"` (varsayılan) ya da `"start"`.
- `tone` — `"plain"` · `"muted"` · `"inverse"` · `"brand"`.
- `width` — `"narrow"` · `"default"` · `"wide"` · `"full"`.
- `space` — `"none"` · `"sm"` · `"md"` · `"lg"`.
- `level` — `1` · `2` · `3`.
- `reveal` — Reveal seçenekleri ya da `false`.
- `id` — çapa bağlantıları için (`<SiteNav links={[{ href: "#pricing" }]}>`).
- `class`, `children`.

## Örnek

```tsx
import { SiteSection, Pricing, StatsBand } from "march/landing";

function Landing() {
  return <>
    <SiteSection id="numbers" tone="muted" width="wide" space="sm">
      <StatsBand items={[{ value: 12000, label: "teams" }, { value: 99.9, decimals: 1, suffix: "%", label: "uptime" }]} />
    </SiteSection>

    <SiteSection id="pricing" eyebrow="Pricing" title="Simple, honest plans" lead="Start free. Upgrade when you grow.">
      <Pricing plans={[{ name: "Free", price: 0, cta: { label: "Start" } }]} />
    </SiteSection>

    <SiteSection tone="inverse" align="start" width="narrow" title="Ready to build?" />
  </>;
}
```

## Erişilebilirlik ve klavye

`<section>`, `aria-labelledby` ile başlığıyla adlandırılır; bu onu gezilebilir bir landmark yapar. Başlığı olmayan bölümün
erişilebilir adı yoktur (`aria-label`'ı kendin ver). Çerçevede etkileşimli bir şey yoktur.

## Sık yapılan hatalar

- Birkaç bölümde `level={1}`: sayfada tek `h1` olmalı.
- `width="default"` bölümüne tam genişlik görsel koymak: iç kutu ortalanmış ve sınırlıdır; `width="full"` kullan.
- Farklı arka plan için SiteSection'ı başka birinin içine koymak: bunun yerine içine bir Card ya da kendi kutunu koy.
- `tone`'un sinyale tepki vermesini beklemek: bir kez okunur; başka bir bölüm çiz ya da kendi sınıfını aç kapat.
