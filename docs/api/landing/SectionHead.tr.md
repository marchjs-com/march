`SectionHead`, bir sayfa bölümünü açan başlık grubudur: üstte küçük bir satır (eyebrow), başlık, alt başlık paragrafı,
eylem düğmeleri sırası ve küçük bir not; hepsi tek blok olarak dizilir ve hizalanır. Hero, SiteSection, CtaBand, Faq,
Newsletter ve ProjectDetail bu grupla başlar. Hepsi için tek bileşen kullanmak yazı boyutlarını, boşlukları ve girişi tüm
sitede aynı tutar; aynı başlığı kendi bloklarında da kullanabilirsin.

## Ne zaman kullanılır

- Özel bir bloğun tepesinde alt başlıklı ve düğmeli başlık: **SectionHead**.
- İçinde başlık olan komple bölüm çerçevesi (genişlik, boşluk, arka plan tonu): **SiteSection**; `eyebrow`, `title`,
  `lead` prop'larından zaten bir SectionHead çizer.
- Medyalı tam ilk ekran: **Hero**.
- Kart ya da panel içi başlık: `size="sm"` ile **SectionHead** ya da düz bir `<h3>`.

## Nasıl çalışır

`<div class="m-section-head m-section-head-<size> m-section-head-<align>">` çizer ve yalnızca verdiğin parçaları koyar:
eyebrow, başlık, alt başlık, eylemler, not, sonra `children`. Metin parçaları düz değer ya da erişimci / sinyal alır;
`title={$name}` canlı kalır.

- **Eyebrow.** Metin ya da sayı, vurgu renginde büyük harfli yazıya dönüşür; başka değer (Badge, hap) olduğu gibi
  kullanılır. `eyebrowHref` eyebrow'u bağlantıya (`<a>`) çevirir.
- **Başlık düzeyi.** `as` `h1`–`h6` seçer (varsayılan `h2`). Boyuta göre değil belge yapısına göre seç: boyut ayrı
  prop'tur.
- **Boyut.** `sm` (kart ya da form), `md` (bölüm, varsayılan), `lg` (eylem çağrısı), `xl` (hero). `align`: `start`,
  `center` (varsayılan) ya da `end`; `width`: `"text"` (okunaklı satır uzunluğu, varsayılan) ya da `"full"`. Üçü de
  sinyal alır.
- **Eylemler.** `actions` eylem nesneleri (bkz. `sectionActions`: ilki primary, diğerleri secondary) ve / veya kendi
  düğümlerini alır. Düğmeler başlangıçtaki boyuta göre bir kez kurulur (`lg` ve `xl` başlıklar büyük düğme alır).
- **Giriş.** `reveal={true}` başlık görünüme kayınca parçaları art arda yükseltir; ayar için Reveal seçenekleri ver.
  Varsayılan giriş yoktur.

## Prop'lar

- `eyebrow`, `eyebrowHref`, `title`, `titleId` (başlığın `id`'si, `aria-labelledby` için kullanışlı), `lead`, `note`.
- `as` — `"h1"`–`"h6"`, varsayılan `"h2"`.
- `actions` — `{ label, href?, onClick?, variant?, icon?, iconEnd? }` ve / veya düğümler dizisi ya da tek düğüm.
- `align`, `size`, `width` — yukarıda anlatıldı.
- `reveal` — `true`, Reveal seçenekleri ya da `false` (varsayılan).
- `children` — notun altında ek içerik.
- `class` — köke ek sınıf.

## Örnek

```tsx
import { SectionHead } from "march/landing";

function Intro() {
  let $name = "March";
  return <section aria-labelledby="intro-title">
    <SectionHead
      eyebrow="New"
      eyebrowHref="/changelog"
      title={`Meet ${$name}`}
      titleId="intro-title"
      lead="A signal-based UI framework with no virtual DOM."
      actions={[
        { label: "Get started", href: "/docs" },                    // primary
        { label: "View on GitHub", href: "https://github.com/…" },  // secondary
      ]}
      note="Free and open source"
      align="start"
      size="lg"
      reveal
    />
  </section>;
}
```

## Erişilebilirlik ve klavye

Başlık gerçek bir başlık öğesidir; sayfa anahatı doğru kalsın diye `as`'ı ayarla (sayfada tek `h1`). `titleId`,
çevreleyen `<section>`'ın `aria-labelledby` ile kendini adlandırmasını sağlar. Düğmeler Tab ile erişilen yerel düğme ya
da bağlantılardır.

## Sık yapılan hatalar

- Daha büyük görünüm için `h2`'ye `size="xl"` vermek: boyut ve başlık düzeyi bağımsızdır; ikisini de ayarla.
- `size` sinyal olunca eylem düğmelerinin boyut değiştirmesini beklemek: bir kez kurulurlar.
- `actions`'a hazır düğüm verip `variant` uygulanmasını beklemek: hazır düğümler olduğu gibi geçer.
- İlk ekranda olan bir başlığa `reveal` vermek: yüklemede yine bir kez oynar.
