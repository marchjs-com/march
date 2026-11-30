`BoxPlot`, sayıların her kategoride nasıl dağıldığını gösterir: değerlerin ortadaki yarısı nerede, ortanca nerede,
"normal" değerler nereye kadar uzanıyor ve hangi değerler aykırı sayılacak kadar uç. Ham değerleri verirsin (güne göre
yanıt süreleri, ekibe göre maaşlar, sınıfa göre notlar), istatistiği bileşen kendisi hesaplar. Sonuç; eksenleri,
ızgarası, araç ipucu, klavye gezintisi ve ekran okuyucular için gizli veri tablosu olan bir SVG grafiktir.

Bir kutu şöyle okunur: kutu birinci çeyrekten (Q1, değerlerin dörtte biri bunun altında) üçüncü çeyreğe (Q3) uzanır;
içindeki çizgi ortancadır (median); iki "bıyık" aykırı olmayan en küçük ve en büyük değere kadar gider; bıyıkların
ötesindeki noktalar aykırı değerlerdir; küçük karo ortalamadır.

## Ne zaman kullanılır

- Grup başına çok sayıda ölçümün var ve ortalamadan çok yayılım seni ilgilendiriyor: **BoxPlot**.
- Dağılımın şeklini (iki tümsek, uzun kuyruk) görmek istiyorsun: `mode="violin"` ya da `"both"`.
- Kategori başına tek sayı var (toplam, adet): **BarChart** ya da **Sparkline** daha yalındır.
- İki sayısal değişkeni birbirine karşı çizmek: **ScatterChart**.
- Beş sayıyı kodda hesaplamak istiyorsan: **boxStats**'ı doğrudan çağır.

## Nasıl çalışır

`BoxPlot` bir kez çalışır ve bir öğe döndürür. Her prop düz değer ya da sinyal / fonksiyon alır; grafik yalnızca buna
bağlı olan kısmı yeniden hesaplar.

- **Veri.** `data` bir dizi, sinyal ya da dizi döndüren fonksiyondur. Bir satır tek değer
  (`{ label: "Pzt", value: 12 }`) ya da liste (`{ label: "Pzt", value: [12, 15, 9] }`) taşıyabilir. Aynı kategorili
  satırlar, ilk görünme sırasıyla birleştirilir; sonlu sayı olmayan değerler atlanır; geçerli değeri olmayan kategori
  çizilmez. Alanları `x` ve `y` seçer (anahtar ya da getter; varsayılan `"label"` ve `"value"`).
- **İstatistik.** Her kategori `boxStats`'tan geçer (çeyrekler, elektronik tablolardaki gibi sıralar arasında doğrusal
  ara değerle bulunur). Bıyıkların erimini `whisker` belirler.
- **Kipler.** `"box"` (varsayılan) kutuyu çizer. `"violin"`, simetrik bir çekirdek yoğunluğu silüeti (yumuşatılmış bir
  histogram), ince bir ortanca işareti ve Q1'den Q3'e bir çizgi çizer. `"both"` kemanı içinde ince bir kutuyla çizer.
  Tüm kemanlar tek bir yoğunluk ölçeğini paylaşır; genişlikleri birbiriyle karşılaştırılabilir.
- **Ölçek.** Değer ekseni, görünen kategorilerin en küçük ve en büyük değerini kapsar, yuvarlak çentik değerlerine
  genişletilir. `yMin` / `yMax` bir ucu sabitler. Gösterge ile bir kategoriyi gizlemek ekseni yeniden ölçekler.
- **Animasyon.** Her kutu anahtarlı bir işarettir: ortancasından büyür, veri değişince biçim değiştirir, kategorisi
  kalkınca ortancasının içine kapanır (`animate`).
- **Boyut.** `width` verilmezse grafik kabını doldurur ve boyutunu izler (henüz ölçülmediyse 640 px genişlik, 280 px
  yükseklikle başlar). `height` 280'i değiştirir.

## Prop'lar

- `data` — satırlar (dizi, sinyal ya da fonksiyon). Yukarıya bak.
- `x` / `y` — kategori ve değer (ya da değer listesi): anahtar ya da getter.
- `mode` — `"box"` (varsayılan), `"violin"` ya da `"both"`.
- `whisker` — `"iqr"` (varsayılan: bıyıklar kutudan 1,5 × IQR içindeki en uzak değere kadar gider), `"minmax"` (en
  küçük ve en büyüğe kadar gider, aykırı değer kalmaz) ya da bir sayı, yani IQR katı (negatif sayı 1,5'e döner).
- `outliers` — bıyıkların ötesindeki değerler için noktalar (varsayılan `true`).
- `mean` — ortalamada karo ve araç ipucunda Mean satırı (varsayılan `true`).
- `showPoints` / `jitter` — her ham değeri kutunun yanında nokta olarak çizer. Saçılma belirlenimlidir (aynı veri hep
  aynı resmi verir). `jitter` genişliğidir; kutu genişliğinin payı olarak (0..1, varsayılan 0,7).
- `horizontal` — kategoriler dikey eksende, kutular yatar.
- `bandwidth` — keman yumuşatması, değer biriminde. Varsayılan: kategori başına hesaplanan Silverman kuralı.
- `boxWidth` — kutu genişliği, kategori bandının payı olarak (0.1..1, varsayılan 0.6).
- `format` / `xFormat` — değerler ve kategori etiketleri için biçimleyici: boru adı (`"number"`), `[boru, ...arg]` ya da
  fonksiyon. Değerler için varsayılan `"number"`.
- `yMin` / `yMax` — değer ekseninin uçlarını sabitler. `grid` (varsayılan `true`), `yTitle` — eksen başlığı.
- `marks` — kategoriler boyunca referans işaretleri: `{ y: 40, label: "Hedef" }`, bant `{ y: [30, 50] }` ya da tüm
  değerlerin bir istatistiği `{ y: "average" }`. Yatay çizimde yatay değer ekseni boyunca çizilir.
- `legend` — burada varsayılan kapalıdır; `true` / `"bottom"` / `"right"` her kategori için bir düğme gösterir, düğme
  kategoriyi gizler.
- `title`, `description`, `empty` (veri yokken yazı, varsayılan "No data", çevrilir), `colors` (kategori başına bir renk, yoksa
  tema paleti), `class`, `width`, `height`, `export` (PNG / SVG / CSV düğmeleri) — ortak grafik prop'ları.
- `xLabel` — gizli tablodaki kategori sütununun başlığı (varsayılan "Category").
- `tooltip` — `true` (varsayılan), `false` ya da `(point) => content`.
- `animate` — `true` (varsayılan), `false`, bir easing adı, bir seçenek nesnesi ya da fonksiyon.

## Olaylar

- `onSelect(point)` — kategoriye tıklanınca ya da grafik odaktayken Enter / Space'e basılınca. `point`
  `{ index, key, label, stats, values }` biçimindedir: `stats` kategorinin `BoxStats`'ı, `values` ham değerleridir.

## Örnek

```tsx
import { BoxPlot } from "march/charts";

function WaitTimes() {
  let $mode: "box" | "violin" | "both" = "both";
  let $picked = "";
  // One row per category with a list of measurements
  const waits = [
    { day: "Mon", minutes: [4, 6, 7, 7, 9, 11, 14, 38] },
    { day: "Tue", minutes: [3, 5, 6, 8, 9, 10, 12] },
    { day: "Wed", minutes: [5, 8, 9, 12, 15, 21, 22, 25] },
  ];
  return (
    <div>
      <button on:click={() => ($mode = $mode === "box" ? "both" : "box")}>Toggle shape</button>
      <BoxPlot
        data={waits} x="day" y="minutes" mode={$mode} showPoints
        format={(v: number) => `${v} min`} yTitle="Waiting time"
        marks={[{ y: 15, label: "Target", color: "danger" }]}
        onSelect={(p) => ($picked = `${p.label}: median ${p.stats.median}`)}
        title="Waiting times by day"
      />
      <p>{$picked}</p>
    </div>
  );
}
```

## Erişilebilirlik ve klavye

SVG `role="img"` taşır, adı `title` ve `description`'dan gelir ve odaklanabilir. Ok tuşları kategoriler arasında
gezer, Home / End ilkine / sonuncuya gider, PageUp / PageDown kategorilerin yüzde onu kadar atlar, Enter ya da Space
seçer, Escape araç ipucunu gizler. Görünmeyen bir tablo her kategori için Count, Min, Q1, Median, Q3, Max ve Mean'i
listeler.

## Sık yapılan hatalar

- Özetlenmiş sayıları (kategori başına tek değer) vermek: kutu için birden çok değer gerekir. Hazır özetler için başka
  bir grafik kullan.
- Gösterge beklemek: varsayılan kapalıdır; `legend` ver.
- Bıyıkları en küçük ve en büyük sanmak: varsayılan `whisker="iqr"` ile 1,5 × IQR'ın ötesindeki değerler nokta olarak
  çizilir. Uç değerlere ulaşmak için `whisker="minmax"` kullan.
- Üç beş değer için `"violin"` kullanmak: üç noktanın yoğunluk tahmini verinin değil yumuşatmanın ürünüdür.
