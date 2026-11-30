`VideoBackground`, içeriğinin arkasına sessiz, döngüde bir video koyar: bir landing sayfasının hero'su, eylem çağrısı
bandı, bir slayt. İçine koyduğun metin ve düğmeler videonun üstünde durur; bir renk katmanı onları okunur tutar. İnsanların
verisine ve dikkatine özen gösterir: afiş görseli önce görünür ve ziyaretçide veri tasarrufu, 2G bağlantı ya da azaltılmış
hareket varsa kalır; küçük bir duraklatma düğmesi herkesin hareketi durdurmasını sağlar.

## Ne zaman kullanılır

- Başlığın arkasında kısa, dekoratif bir döngü: **VideoBackground**.
- Arka plan görseli, gradyan ya da canvas efekti: **Overlay** (VideoBackground onun üzerine kuruludur).
- Ziyaretçinin izlemesi gereken, sesli ve kontrollü video: arka plan değil, normal bir video oynatıcı.
- Başlık ve düğmeli hero: **Hero**; medya olarak VideoBackground.

## Nasıl çalışır

Arkada video türünde bir `Overlay`, üstünde isteğe bağlı bir renk katmanı ve en üstte `.m-vbg-content` içinde
`children`'ın olduğu bir `<div class="m-vbg">` kökü çizer. Yükleme işini Overlay yapar.

- **Önce afiş.** `poster` görseli hemen çizilir. Video yalnız medya "sessiz" değilse getirilir ve oynatılır: yani
  `prefers-reduced-motion` açıkken, `saveData` varken ya da bağlantı 2G iken değil. Bu durumlarda afiş kalır ve duraklatma
  düğmesi çizilmez.
- **Yalnız görünürken oynar.** Video görüntü alanındayken oynar, sayfadan çıkınca durur.
- **Renk katmanı.** `tint`: `"dark"` (varsayılan), `"light"`, `"brand"` ya da `"none"`; `tintOpacity` gücüdür, 0–1
  (varsayılan 0,45). Bir vinyet katmanıdır; kenarlarda metni okunur tutar.
- **Duraklatma düğmesi.** `controls` `false` değilse köşedeki küçük yuvarlak bir IconButton oynat / duraklat arasında
  geçiş yapar (WCAG 2.2.2: hareketli içerik durdurulabilmeli). Ziyaretçi duraklatırsa video kaydırmayla çıkıp girse de
  duraklı kalır.
- `src` erişimci olabilir, dosya değişebilir; `position` videonun `object-position` değeridir (`"center"`, `"50% 30%"`).

## Prop'lar

- `src` — mp4 ya da webm dosyasının URL'si (metin ya da erişimci), zorunlu.
- `poster` — afiş görselinin URL'si.
- `tint`, `tintOpacity`, `position`.
- `controls` — `false` duraklatma düğmesini kaldırır.
- `icons` — `{ play?, pause? }`: kendi ikonların (ikon ya da düğüm).
- `labels` — `{ play?, pause? }`: erişilebilir adlar, varsayılan "Play background video" ve "Pause background video".
- `class`, `children`.

## Örnek

```tsx
import { VideoBackground, SectionHead } from "march/landing";

function Banner() {
  return <VideoBackground src="/media/city.webm" poster="/media/city.jpg" tint="dark" tintOpacity={0.5} position="50% 40%">
    <SectionHead
      as="h1"
      size="xl"
      title="Build the web you imagined"
      lead="From idea to launch in an afternoon."
      actions={[{ label: "Get started", href: "/signup" }]}
    />
  </VideoBackground>;
}
```

## Erişilebilirlik ve klavye

Video dekoratiftir ve yardımcı teknolojiden gizlenir; asıl içerik üstüne koyduğundur. Duraklatma düğmesi odaklanabilir,
duruma göre değişen erişilebilir bir ada sahiptir ve Enter ile Boşluk'la çalışır. Metin kontrastını yüksek tut:
görüntüye güvenmek yerine `tint` kullan.

## Sık yapılan hatalar

- Konuşmalı videoda kullanmak: sessizdir ve yalnız süs içindir.
- `poster` vermemek: video yüklenene dek (ya da sessiz kipte) görünecek bir şey olmaz.
- Ağır dosyalar: döngüleri kısa tut (birkaç saniye, birkaç MB), webm ya da mp4; mobil veride de yüklenir.
- Uzun bir döngüde `controls={false}`: ziyaretçiler hareketi artık durduramaz.
