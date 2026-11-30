`Testimonials`, müşterilerin seni nasıl anlattığını gösterir. Her alıntı; alıntı metni, isteğe bağlı yıldız puanı, avatar,
kişinin adı ve rolünden oluşan bir karttır. Dört düzen aynı kartları farklı sunar: **grid** (eşit satırlar), **marquee**
(farklı hızlarda akan iki sonsuz sıra), **wall** (altta solan ve "Show more" düğmesi olan duvar düzeni) ve **slider**
(kaydırma, düğmeler ve noktalarla her seferinde bir kart).

## Ne zaman kullanılır

- Alıntılar ve yorumlar: **Testimonials**.
- Alıntı yerine şirket logoları: **LogoCloud**.
- Soru ve cevaplar: **Faq**.
- Tek büyük alıntı: düz bir `<blockquote>` ya da bir Card.

## Nasıl çalışır

Bileşen her öğe için bir kart kurar (`<figure>` olarak `Card`, içinde `<blockquote>` ve kişinin Avatar'lı bir `ListRow`
olduğu `<figcaption>`). Düzeni `variant` belirler:

- **grid** (varsayılan): `cols` sütunda (1, 2 ya da 3; varsayılan 3) kartlar; dar ekranda azalır. Kartlar Reveal ile girer
  (yükselir, art arda).
- **marquee**: öğeler iki yarıya bölünür; her biri kendi `speed` hızında (varsayılan saniyede `[28, 20]` px) akan bir
  `Marquee` sırasıdır. Şerit ekrandan geniş olana dek tekrarlanır; kopyalar ekran okuyuculardan gizlenir. Azaltılmış
  harekette hareket durur.
- **wall**: kapalıyken altta kesilip solan, masonry sütun düzeni. 6'dan fazla öğe varsa ve `more` `false` değilse bir
  "Show more" / "Show less" düğmesi açar kapar (`aria-expanded`). `more={false}` ile duvarın tamamı açıktır.
- **slider**: aynı anda `cols` kart (varsayılan 1) gösteren bir `Carousel`; kaydırma, düğmeler ve noktalar vardır;
  erişilebilir adı `labels.slider`'dır ("Testimonials").
- **Kart parçaları.** `rating` (sayı; öğenin puanı varsa ve `rating` `false` değilse salt okunur yıldız çizilir),
  `ratingColor`, `avatar` (`false` avatarı gizler; öğenin `avatar`'ı bir görsel URL'sidir, yoksa addan baş harfler),
  `quotes` (`false` tırnak işaretlerini kaldırır).

## Prop'lar

- `items` — `{ quote, name, role?, avatar?, rating? }[]`. `name` metindir (avatar baş harflerini besler).
- `variant`, `cols`, `rating`, `ratingColor`, `avatar`, `quotes`, `more`, `speed`.
- `reveal` — Reveal seçenekleri ya da `false` (yalnız grid ve wall).
- `labels` — `{ more, less, slider, rating(value) }`: düğme metinleri, slider'ın erişilebilir adı ve puanın erişilebilir
  metni (varsayılan "<n> out of 5").
- `class` — köke ek sınıf.

## Örnek

```tsx
import { Testimonials, SiteSection } from "march/landing";

const quotes = [
  { quote: "We replaced three tools with one.", name: "Ada Lovelace", role: "CTO, Analytical Co.", rating: 5 },
  { quote: "Setup took an afternoon.", name: "Grace Hopper", role: "Engineer", rating: 5, avatar: "/people/grace.jpg" },
  { quote: "Support answered in minutes.", name: "Alan Turing", role: "Founder" },
];

function Reviews() {
  return <SiteSection eyebrow="Customers" title="Loved by builders">
    <Testimonials items={quotes} variant="marquee" speed={[24, 18]} />
    {/* or a wall that opens on demand */}
    <Testimonials items={quotes} variant="wall" labels={{ more: "Show all reviews" }} />
  </SiteSection>;
}
```

## Erişilebilirlik ve klavye

Her kart bir `<blockquote>` içeren `<figure>`'dır; kişi `<cite>` ile bir `<figcaption>` içindedir. Puanlar "5 out of 5"
diye okunur (özelleştirilebilir). Duvar düğmesi `aria-expanded` bildirir; slider'ın düğmeleri ve noktaları klavyeyle
kullanılır. Marquee'nin çoğaltılmış kartları ekran okuyuculardan gizlenir ve azaltılmış harekette akış durur.

## Sık yapılan hatalar

- `marquee`'ye çok kısa liste vermek: şerit tekrarlanır, çalışır, ama aynı alıntılar hemen iki kez görünür.
- `reveal`'ın marquee ya da slider'ı etkilemesini beklemek: yalnız grid ve wall'a uygulanır.
- `wall`'da 7'den az öğeyle düğme beklemek: düğme yalnız 6'dan fazla öğede çıkar.
- Hiçbir öğeye `avatar` vermeyip `avatar`'ı açık bırakmak: baş harfler gösterilir, çoğunlukla sorun olmaz.
