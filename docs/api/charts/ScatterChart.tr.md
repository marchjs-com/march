`ScatterChart`, verinin her satırını (x, y) noktasında bir nokta olarak çizer; böylece iki sayının ilişkili olup olmadığını
görürsün: boy ve kilo, fiyat ve puan, reklam harcaması ve satış. `size` ile üçüncü bir sayı eklersen noktalar, alanı o
sayıyla orantılı kabarcıklara dönüşür. Noktaları bir `group`'a göre renklendirip biçimlendirebilir (her grup bir seri,
göstergede açılıp kapanır) ve ilişkinin gücünü görmek için r² değerli bir en küçük kareler `trend` çizgisi
çizdirebilirsin. x ekseni zaman da olabilir.

## Ne zaman kullanılır

- Öğe başına iki sayısal ölçü; ilişki, kümeler ya da aykırı değer arıyorsun: **ScatterChart**.
- Üstüne üçüncü bir ölçü (nüfus, ciro): kabarcık grafiği için `size` ver.
- Sıralı bir x üzerinde değişen değer (tek ölçünün zaman serisi): çizgi grafik; çok sayıda minik eğilim: **Sparkline**.
- Kategori başına sayı ya da toplam: çubuk grafik; bir kategorinin içindeki yayılım: **BoxPlot**.

## Nasıl çalışır

`ScatterChart` bir kez çalışır ve bir öğe döndürür; her prop düz değer ya da sinyal / fonksiyon alır. Her satır bir
noktadır ve anahtarlı bir listeden çizilir: yeni noktalar büyüyerek girer, veri değişince noktalar yeni yer ve boylarına
kayar, kaybolanlar küçülerek çıkar.

- **Veri.** `data` satır listesidir; `x` ve `y` (varsayılan anahtarlar `"x"` ve `"y"`) sayıları okur (anahtar ya da
  getter). x ya da y'si sonlu sayı olmayan satırlar atlanır. İlk 20 satırın x'i hep tarihse zaman ekseni algılanır (`xType`
  `"linear"` ya da `"time"`'ı zorlar).
- **Kimlik.** Bir noktanın kimliği, veri değişince hangi noktanın nereye gideceğini belirler. `key` ver (anahtar ya da
  getter), ya da `label` ver; yoksa satır sırası kullanılır. Aynı kimlikler `#1`, `#2` ekini alır.
- **Kabarcıklar.** `size` ile yarıçap, *alan* değerle orantılı olacak biçimde `sizeRange` (varsayılan `[4, 26]` px)
  arasında seçilir; boyu olmayan satır en küçük yarıçapı, tüm boylar eşitse ortadakini alır. `size` yoksa her noktanın
  yarıçapı `radius`'tur (varsayılan 5).
- **Gruplar.** `group` her noktayı bir seriye atar; her değer paletten (ya da `colors`'tan) bir renk ve göstergede bir
  düğme alır (iki ya da daha fazla grup varsa ya da `legend={true}` ile görünür; `legend={false}` gizler).
  `groupLabels` grup değerlerini görünen adlara eşler. `shape` simgeyi belirler: `"circle"` (varsayılan), `"square"`,
  `"diamond"`, `"triangle"`, gruba göre bir liste ya da dördünü sırayla dolaşan `"auto"`; gruplar renkle birlikte
  şekille de ayrışır.
- **Eksenler.** İki eksen de veriyi kapsayan yuvarlak çentiklere genişletilir; `xMin`, `xMax`, `yMin`, `yMax` bir ucu
  sabitler. `grid` varsayılan olarak iki yönde çizgi gösterir, ya da yalnızca `"x"` / `"y"`. `xTitle` ve `yTitle`
  eksenleri adlandırır.
- **Eğilim.** `trend` (ya da `"linear"`), her grubun görünen noktalarına `y = eğim × x + kesişim` biçiminde sıradan en
  küçük kareler doğrusu uydurur ve x aralığı boyunca çizer; ucunda r² yazar (`trendLabel`: `false` gizler ya da
  `(fit) => text`). Bkz. `linearFit`.
- **İşaretler.** `marks` referans çizgileri ve bantları çizer: `{ x: 50 }`, `{ y: 100 }`, `{ y: "average" }` ya da bir
  noktaya not `{ at: [x, y], label }`; çeyrekler ve hedefler için işe yarar.
- **Üstüne gelme.** İmleç kendisine en yakın noktayı seçer (her noktanın kenarına uzaklığa göre); küçük noktalar kolay
  yakalanır.

## Prop'lar

- `data`, `x`, `y`, `size`, `sizeRange`, `radius`, `group`, `groupLabels`, `label`, `key`, `shape`, `xType` — veri ve
  görünüm (yukarıda).
- `xFormat` — x etiketleri (boru adı, `[boru, ...arg]` ya da fonksiyon). `format` — y değerleri (varsayılan
  `"number"`); `sizeFormat` — boy değerleri.
- `xMin`, `xMax`, `yMin`, `yMax`, `grid`, `xTitle`, `yTitle` — eksenler.
- `trend`, `trendLabel`, `marks` — yukarıdaki gibi.
- `xLabel`, `yLabel`, `sizeLabel` — araç ipucu ve gizli tablodaki başlıklar (varsayılan: verdiğin anahtarlar).
- `tooltip` — `true` (varsayılan), `false` ya da `(point) => content`.
- `animate`, `title`, `description`, `empty`, `legend`, `colors`, `class`, `width`, `height`, `export` — ortak grafik
  prop'ları.

## Olaylar

- `onSelect(point)` — tıklanınca ya da odaktaki noktada Enter / Space'e basılınca. `point`
  `{ index, key, datum, x, y, size, group, label }` biçimindedir: `index` satırın `data`'daki sırası, `datum` satır,
  `x` özgün x değeri (zaman satırlarında `Date`), `group` ise `group` vermediysen `null`'dır.

## Örnek

```tsx
import { ScatterChart } from "march/charts";

function Countries() {
  let $trend = true;
  const countries = [
    { name: "Aland", gdp: 12, life: 71, pop: 10, region: "North" },
    { name: "Borea", gdp: 25, life: 76, pop: 40, region: "North" },
    { name: "Cabo", gdp: 8, life: 66, pop: 25, region: "South" },
    { name: "Dara", gdp: 31, life: 79, pop: 80, region: "South" },
    { name: "Elmo", gdp: 18, life: 73, pop: 15, region: "South" },
  ];
  return (
    <div>
      <label><input type="checkbox" checked={$trend} on:change={(e) => ($trend = e.currentTarget.checked)} /> Trend lines</label>
      <ScatterChart
        data={countries} x="gdp" y="life" size="pop" group="region" label="name" shape="auto" trend={$trend}
        xTitle="GDP per person (k$)" yTitle="Life expectancy" xLabel="GDP" yLabel="Life" sizeLabel="Population (M)"
        marks={[{ y: "average", label: "Average" }]}
        onSelect={(p) => console.log(p.label, p.x, p.y)}
        title="Wealth and life expectancy"
      />
    </div>
  );
}
```

## Erişilebilirlik ve klavye

SVG `role="img"` taşır, `title` / `description` alır ve odaklanabilir. Ok tuşları, Home / End ve PageUp / PageDown
noktalar arasında x ekseni boyunca sırayla gezer (bir halka odaktaki noktayı işaretler, araç ipucu takip eder), Enter ya
da Space seçer, Escape araç ipucunu gizler. Gizli bir tablo ad, grup, x, y ve boyu (kullandığın sütunları) listeler.
`shape="auto"` kullanırsan gruplar şekille de ayrışır; yani tek ipucu renk olmaz.

## Sık yapılan hatalar

- `size`'ı yarıçap sanmak: bu alandır; iki kat büyük bir değer yaklaşık 1,4 kat geniş bir kabarcıktır.
- Sayıları yazı olarak vermek (`"12,5"`): değerler sayı ya da `Number()`'ın kabul ettiği yazılar (`"12.5"`) olmalı;
  yoksa satır atlanır.
- `trend`'in gizli grupları da kapsayacağını beklemek: her grubun görünen noktalarına uydurulur.
- Canlı veride `label` olmadan `key` vermemek: noktalar satır sırasıyla eşleşir; ortaya satır eklemek diğer noktaları
  yeni yerlerine kaydırır.
