`Heatmap`, rengi bir sayının büyüklüğünü anlatan küçük karelerden oluşan bir ızgara çizer: koyu kare daha büyük değerdir.
İki biçimi vardır. Düz ızgarada her eksene bir kategori konur (gün × saat, ürün × bölge) ve her kare o tablonun bir
hücresidir. Takvim biçimi günlük bir değeri haftalar ve haftanın günleri olarak dizer; kod barındırma sitelerindeki
katkı grafiği gibi: son haftalarda ya da bir yıl boyunca günlük etkinlik, satış, antrenman ya da hata sayısı. Sayı
tablosunda zor görülen örüntüler (yoğun saatler, sakin hafta sonları) göze çarpar.

## Ne zaman kullanılır

- İki kategorinin her çifti ya da her gün için bir sayı: **Heatmap**.
- Harita üzerindeki değerler: **ChoroplethMap**.
- Tek bir serinin zamana göre eğilimi: çizgi grafik ya da **Sparkline**; değerlerin dağılımı: **BoxPlot**.
- Az hücre ve kesin sayılar önemliyse: tablo.

## Nasıl çalışır

`Heatmap` bir kez çalışır ve bir öğe döndürür; her prop düz değer ya da sinyal / fonksiyon alır.

- **Izgara kipi (varsayılan).** `data` satır listesidir; `x` (varsayılan anahtar `"x"`) sütun, `y` (`"y"`) satır,
  `value` (`"value"`) sayıdır. Aynı hücreye düşen satırlar toplanır. Sütun ve satırlar, `xDomain` / `yDomain` vermezsen
  ilk görünme sırasıyla gelir; bunlar sırayı sabitler ve verinin içermediği boş hücreleri de ekler. Verisi olmayan
  hücreler 0. düzeyde çizilir.
- **Takvim kipi** (`calendar`). `x` bir tarih olmalıdır (`Date`, ISO yazısı ya da zaman damgası); gün başına bir hücre
  olur, aynı günün değerleri toplanır. Sütunlar haftalar, satırlar `firstDay` ile başlayan haftanın günleridir
  (0 = Pazar … 6 = Cumartesi; varsayılan yerel ayarınki). Yalın `calendar`, `to`'da (yoksa verideki en son tarihte,
  o da yoksa bugün) biten son 12 haftayı gösterir; `calendar={{ weeks: 26 }}` sayıyı değiştirir; `from` ve `to`
  kesin bir aralık seçer (örneğin tam bir yıl); aralığın dışındaki günler boş kalır. Verisi olmayan günlerin değeri 0'dır.
  Ay adları haftaların üstüne (`months`), gün adları satırların yanına (`dayLabels`: Pzt, Çar, Cum için `true`, `"all"`
  ya da `false`) yazılır; ikisi de yerel ayarı izler.
- **Düzeyler.** Bir değer `levels` basamaktan birine eşlenir (varsayılan 5): 0. düzey boş ya da ≤ 0'dır, diğerleri
  `max`'a (varsayılan en büyük değer) kadar olan aralığı eşit paylaşır; bkz. `heatLevel`. Renkler temadan gelir
  (vurgu renginin artan şiddeti); 5'ten çok düzeyde o kadar ton elde edersin (vurgu renginin yüzeyle eşit adımlarla karışımı); 5 düzey temanın
  basamaklarını korur.
- **Düzey açıklaması.** Izgaranın altında "Az ▢▢▢▢▢ Çok" ölçeği (`levelLegend`; takvim kipinde varsayılan açık;
  `{ less, more }` sözcükleri değiştirir). Seri açıklaması yoktur, bu yüzden `legend` kullanılmaz.
- **Hücre görünümü.** `cellSize` (px; varsayılan: hücreler genişliğe sığar, en çok 30), `gap` (varsayılan 2, çok küçük
  hücrelerde 1), `radius` (varsayılan 2; boyutun yarısı nokta yapar). `cell` adımı ayarlamanın eski yoludur.
  `height` verilmezse yükseklik ızgarayı izler.
- **Hareket.** Hücreler ilk çizimde belirir (çapraz dalga için `stagger` ver), değer değişince şişip yeni tonuna geçer,
  takvim bir hafta ilerleyince kayar, çıkınca küçülerek kaybolur (`animate`).

## Prop'lar

- `data`, `x`, `y`, `value`, `xDomain`, `yDomain` — veri (yukarıda).
- `calendar`, `from`, `to`, `end` (`to`'nun eski adı), `firstDay`, `months`, `dayLabels` — takvim.
- `levels`, `max`, `levelLegend` — renk basamakları.
- `cellSize`, `gap`, `radius`, `cell` — hücreler.
- `xFormat` — sütun etiketlerinin biçimi; takvim kipinde araç ipucundaki tarihin biçimi (varsayılan uzun tarih).
  `yFormat` — satır etiketleri. `format` — araç ipucu ve tablodaki hücre değerleri.
- `valueLabel` — araç ipucundaki değer satırının etiketi (varsayılan "Value").
- `tooltip` — `true` (varsayılan), `false` ya da `(point) => content`.
- `animate`, `title`, `description`, `empty`, `class`, `width`, `height`, `export` — ortak grafik prop'ları.

## Olaylar

- `onSelect(point)` — hücreye tıklanınca ya da etkin hücrede Enter / Space'e basılınca. `point`
  `{ index, x, y, value, label, datum }` biçimindedir: `x` sütun etiketi (takvim kipinde `Date`), `y` satır etiketi,
  `value` sayı (veri yoksa `null`), `datum` ise hücre `{ key, xi, yi, value, label, date? }`.

## Örnek

```tsx
import { If } from "march";
import { Heatmap } from "march/charts";

function Activity() {
  let $mode: "grid" | "calendar" = "calendar";
  // One row per day
  const days = Array.from({ length: 60 }, (_, i) => ({
    date: new Date(2025, 0, 1 + i), commits: (i * 7) % 11,
  }));
  // One row per weekday and hour
  const visits = [
    { day: "Mon", hour: "09", n: 40 }, { day: "Mon", hour: "10", n: 55 },
    { day: "Tue", hour: "09", n: 12 }, { day: "Tue", hour: "10", n: 61 },
  ];
  return (
    <div>
      <button on:click={() => ($mode = $mode === "grid" ? "calendar" : "grid")}>Switch view</button>
      <If when={$mode === "calendar"}>
        <Heatmap data={days} x="date" value="commits" calendar={{ weeks: 12 }} title="Commits per day"
          onSelect={(p) => console.log(p.x, p.value)} />
        <Else>
          <Heatmap data={visits} x="hour" y="day" value="n" xDomain={["09", "10", "11"]} yDomain={["Mon", "Tue", "Wed"]}
            title="Visits by weekday and hour" />
        </Else>
      </If>
    </div>
  );
}
```

## Erişilebilirlik ve klavye

SVG `role="img"` taşır, `title` / `description` alır ve odaklanabilir. Izgara kipinde ok tuşları komşu hücreye geçer;
takvim kipinde Yukarı / Aşağı bir gün, Sol / Sağ bir hafta gider. Home / End ilk / son hücreye atlar, Enter ya da Space
seçer, Escape araç ipucunu gizler. Gizli bir tablo tüm değerleri, ısı haritasının her satırı için bir satır olarak
yineler. Değeri yalnızca renk taşır; bu yüzden `format` ver ve araç ipucunu açık tut.

## Sık yapılan hatalar

- `calendar` olmadan `x` olarak tarih vermek: her ayrı tarih kendi sütununu oluşturur.
- Sıralı kategoriler için `xDomain` / `yDomain` vermemek: sıra verinin sırasıdır, "Paz" ilk gelebilir.
- Düzeyleri kesin bir ölçek sanmak: bir renk basamağı geniş bir aralığı kapsar; kesin değeri araç ipucundan oku.
