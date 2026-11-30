`CandlestickChart`, bir fiyatı zaman içinde yatırımcıların okuduğu biçimde çizer. Verinin her satırı bir mum olur: gövde
açılış fiyatından kapanış fiyatına uzanır, ince fitil dönemin en düşük fiyatından en yükseğine gider. "Yükselen" renkteki
mum açılışına eşit ya da yukarıda kapanmıştır; "düşen" renkteki aşağıda. İsteğe bağlı eklentiler: hacim bölmesi,
hareketli ortalamalar, son fiyat çizgisi, aralık gezgini, sürükleyerek yakınlaştırma ve yeni satırlar geldikçe kayan
canlı bir pencere. Yalnızca veri gösterir; veriyi asla değiştirmez.

## Ne zaman kullanılır

- Dönem başına açılış / en yüksek / en düşük / kapanış verisi (hisse, kripto, döviz, günlük aralığı olan her metrik):
  **CandlestickChart**.
- Yalnızca kapanış fiyatının eğilimi: aynı bileşen `type="line"` ile ya da genel seriler için çizgi grafik.
- Tablo hücresinde ya da kartta minik bir eğilim: **Sparkline**.
- Grup başına çok sayıda değerin dağılımı: **BoxPlot**.

## Nasıl çalışır

`CandlestickChart` bir kez çalışır ve bir öğe döndürür; her prop düz değer ya da sinyal / fonksiyon alır. Büyüyen bir
sinyal verirsen (`data={$candles}`) grafik onu izler: yeni mum açılış fiyatından büyür, diğerleri sola kayar, eksenler
yeni alana süzülür.

- **Satırlar.** `data` zamana göre sıralı bir dizidir (ya da onu döndüren sinyal / fonksiyon). `x` zamanı okur
  (varsayılan anahtar `"date"`); `open`, `high`, `low`, `close` fiyatları okur (varsayılanlar aynı sözcükler).
  Sayısal kapanışı olmayan satır atlanır. Eksik açılış kapanışa eşitlenir; en yüksek ve en düşük, açılışı ve kapanışı
  her zaman kapsayacak biçimde genişletilir.
- **Zaman ekseni.** Grafik `x` değerlerine bakar: tarihler ve epoch milisaniyeleri (yaklaşık 1973'ten büyük sayılar)
  zaman ekseni, diğer sayılar doğrusal eksen, geri kalan her şey satır sırası (band) verir. `xType` `"time"`,
  `"linear"` ya da `"band"`'ı zorlar. Her mum `x`'i ile anahtarlanır; dizi yenilense de satır kimliğini korur.
- **Türler.** `type="candle"` (varsayılan) gövde ve fitil çizer; `"ohlc"` açılış için solda, kapanış için sağda çentiği
  olan çubuklar çizer; `"line"` kapanış fiyatını çizgi olarak çizer.
- **Hacim.** `volume` verirsen (anahtar ya da getter) fiyat bölmesinin altında hacim çubuklu bir bölme belirir. Kendi
  biçimi vardır (`volumeFormat`, varsayılan `"compact"`, 1,2K gibi). Göstergeden açılıp kapanır.
- **Hareketli ortalamalar.** `ma={[20, 50]}` kapanışın 20 ve 50 satırlık basit hareketli ortalamasını çizer (değerler
  1'den büyük olmalı). Ortalama tüm satırlar üzerinden hesaplanır; yakınlaştırma ya da pencere değerleri değiştirmez.
- **Son fiyat.** En son kapanışta kesik çizgi ve etiket (`lastPrice`, varsayılan `true`); fiyat ekseni sağdadır.
- **Pencere, yakınlaştırma, gezgin.** `window={120}` (ya da `{ last: 120 }`, zaman ekseninin son bir saati için
  `{ ms: 3_600_000 }`) yalnızca en son satırları gösterir; canlı akış sabit genişlikte kalır. `zoom` (varsayılan
  `true`) kullanıcının çizim üzerinde sürükleyerek bir aralığa yakınlaşmasını sağlar; çift tıklama, Escape ya da
  "Reset zoom" düğmesi geri alır. `navigator` (`true` ya da px yüksekliği; varsayılan 48) grafiğin altına küçük bir
  genel bakış ekler; görünen pencere orada sürüklenip boyutlandırılır.
- **Eşleme.** Aynı `sync` adına sahip grafikler tek bir artı imlecini paylaşır; fiyat grafiği ile gösterge grafiği
  birlikte hareket eder.

## Prop'lar

- `data`, `x`, `xType`, `open`, `high`, `low`, `close`, `volume` — veri (yukarıda).
- `type` — `"candle"` (varsayılan), `"ohlc"` ya da `"line"`.
- `up` / `down` — yükselen ve düşen mumların renkleri: tema belirteci (`"success"`, `"brand-green"`…), özel özellik
  adı (`"--x"`) ya da herhangi bir CSS rengi. Varsayılan: temanın iyi ve kötü renkleri.
- `ma`, `lastPrice`, `window`, `navigator`, `zoom`, `sync` — yukarıda anlatıldı.
- `marks` — referans işaretleri: fiyat çizgisi `{ y: 150 }`, bant `{ y: [140, 160] }`, tarih çizgisi
  `{ x: "2025-03-01" }` ya da bir noktaya not `{ at: [x, y], label: "Bilanço" }`.
- `grid` — `true` (varsayılan, yatay çizgiler), `false` ya da `"both"`.
- `format` — fiyat biçimi (boru adı, `[boru, ...arg]` ya da fonksiyon; varsayılan `"number"`). `xFormat` — zaman
  etiketleri (varsayılan görünen aralığa göre seçilir).
- `labels` — araç ipucu satırlarının ve tablo başlıklarının yazıları: `{ open, high, low, close, volume, change }`.
- `xLabel` — gizli tablodaki zaman sütununun başlığı (varsayılan "Date").
- `tooltip` — `true` (varsayılan), `false` ya da `(point) => content`. Varsayılan; açılış, en yüksek, en düşük,
  kapanış, değişim ve hacmi gösterir. "Change", kapanışın bir önceki mumun kapanışına göre değişimidir (ilk mumda kendi
  açılışına göre).
- `legend` — hareketli ortalama ya da hacim varsa varsayılan olarak görünür; `false` gizler. Öğeler kendi serilerini
  gizler.
- `animate`, `title`, `description`, `empty`, `class`, `colors`, `width` (kap genişliği), `height` (varsayılan 320),
  `export` — ortak grafik prop'ları.

## Olaylar

- `onSelect(point)` — muma tıklanınca ya da grafik odaktayken Enter / Space'e basılınca. `point`: `index`,
  `datum` (senin satırın), `x` (zaman ekseninde bir `Date`), `label` (biçimlenmiş zaman), `open`, `high`, `low`,
  `close`, `volume` (ya da `null`), `change` (kesir; 0.02 = %2 artış) ve `up`.

## Örnek

```tsx
import { CandlestickChart } from "march/charts";

function Price() {
  // The newest candle is appended; the chart slides and keeps the last 90
  let $candles = [
    { date: "2025-03-03", open: 101, high: 106, low: 99, close: 104, vol: 1_200_000 },
    { date: "2025-03-04", open: 104, high: 105, low: 98, close: 99, vol: 2_100_000 },
    { date: "2025-03-05", open: 99, high: 103, low: 97, close: 102, vol: 1_700_000 },
  ];
  const push = (c: (typeof $candles)[number]) => { $candles = [...$candles, c]; };
  return (
    <div>
      <button on:click={() => push({ date: "2025-03-06", open: 102, high: 110, low: 101, close: 109, vol: 2_600_000 })}>
        Next day
      </button>
      <CandlestickChart
        data={$candles} x="date" volume="vol" ma={[2]} window={90} navigator
        format={["number", 2]} height={360} title="ACME daily"
        marks={[{ y: 100, label: "Support", color: "danger" }]}
        onSelect={(p) => console.log(p.label, p.close, p.change)}
      />
    </div>
  );
}
```

## Erişilebilirlik ve klavye

SVG `role="img"` taşır, `title` / `description` alır ve odaklanabilir. Ok tuşları, Home / End ve PageUp / PageDown
etkin mumu değiştirir (araç ipucu ve artı imleci takip eder), Enter ya da Space seçer, Escape yakınlaştırmayı sıfırlar
ve araç ipucunu gizler. Gizli bir tablo her satırın zamanını, açılış, en yüksek, en düşük, kapanış değerlerini ve
(hacim varsa) hacmini listeler.

## Sık yapılan hatalar

- Sırasız satırlar: grafik artan zaman sırasını varsayar; çizgi, pencereler ve gezgin buna dayanır.
- ISO olmayan tarih yazıları (`"03/04/25"`): yalnızca `YYYY-MM-DD…` yazıları, `Date` nesneleri ve epoch sayıları zaman
  olarak tanınır; gerisi satır sırasına (band eksene) düşer. ISO yazı kullan.
- `ma`'nın pencerede yeniden başlayacağını sanmak: `data`'nın ilk satırından itibaren hesaplanır.
- Yalnızca renge güvenmek: yükselen ve düşen mumlar esas olarak renkle ayrılır; renk körü kullanıcılar için ayırt
  edilebilir bir `up` / `down` çifti seç ya da `type="ohlc"` ve araç ipucundaki Change satırını kullan.
