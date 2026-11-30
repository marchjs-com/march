`WaterfallChart`, bir sayının bir başka sayıya adım adım nasıl dönüştüğünü anlatır. Bir değerle başlar, her artışı ve azalışı
önceki adımın bittiği yerden yüzdürür; ara toplamlar ve son toplam eksende durur. Bir kâr köprüsünün (ciro → net kâr), aylık
nakit akışının, bütçe sapmasının ya da "A ile B arasında ne değişti" hikâyesinin şekli budur. Artışların, azalışların ve
toplamların ayrı renkleri vardır, kesik çizgili bağlayıcılar çubukları birbirine bağlar ve her çubuk işaretli değerini taşır.

## Ne zaman kullanılır

- Arada olan değişimlerle açıklanan bir başlangıç ve bir bitiş değeri: **WaterfallChart**.
- Birikimli toplamı olmayan, zamana yayılmış değerler: **LineChart** ya da çubuk grafik.
- Bir andaki bütünün parçaları: çubuk grafik; çok parça için **Treemap**.
- Değişimiyle tek bir KPI: **Stat**.

## Nasıl çalışır

Grafik bir kez çalışır; `data`, `start`, `totals` ve diğerleri sinyal ya da getter olabilir, değişince çubuklar kayar.

- **Satırlar adımdır.** `data`'nın her satırı bir sütundur: `x` (varsayılan `"label"`) adı, `y` (varsayılan `"value"`)
  değişimi, artı ya da eksi. Pozitif adım artış ("up"), negatif adım azalış ("down") olarak, kendinden önceki birikimli
  toplamın bulunduğu yerden başlayarak çizilir.
- **Başlangıç ve bitiş.** `start`, değeri sıfırdan çıkan ilk bir sütun ekler (adı `startLabel`, varsayılan "Start").
  `totals="end"` (ya da `true`) sona son birikimli toplamı gösteren bir sütun ekler (adı `totalLabel`, varsayılan "Total").
  `start` olmadan birikimli toplam 0'dan başlar.
- **Ara toplamlar.** `total` alanı (anahtar ya da getter, varsayılan `"total"`) doğru olan satır bir ara toplamdır: o andaki
  birikimli toplamı gösterir, kendi `y`'si yok sayılır.
- **Renkler.** Artışlar temanın "good" grafik rengini, azalışlar "bad" rengini, başlangıç, ara toplam ve toplam sütunları
  nötr rengi alır. `upColor`, `downColor` ve `totalColor` ile değiştirilir (`"brand-blue"` gibi bir tema belirteci, bir
  `--ozel-degisken` ya da CSS rengi); `colors={[up, down, total]}` aynısını tek prop'ta verir.
- **Yerleşim.** Çubuklar varsayılan olarak dikeydir; `horizontal` (ya da `orientation="horizontal"`) adları y eksenine alır
  ve çubukları sağa uzatır. `connectors` (varsayılan `true`) her çubuğun ucundan sonrakine kesik çizgi çeker, `labels` her
  çubuğa değeri yazar (`true`, `false` ya da `(point) => string`), `grid` ızgarayı açıp kapatır, `yMin` ve `yMax` değer ekseni
  uçlarını sabitler.
- **Referans işaretleri.** `marks`, hedef çizgileri (`{ y: 100000, label: "Hedef" }`), bantlar (`{ y: [a, b] }`), birikimli
  toplamların ortalamasını (`{ y: "average" }`) ya da sütun işaretini (`{ x: "Q1" }`) çizer. İşaretler dikey yerleşimde çalışır.
- **Nokta nesnesi.** `tooltip` ve `onSelect` `{ label, kind, value, from, to, datum }` alır: `kind` `"up"`, `"down"` ya da
  `"total"`; `value` adım (toplamlarda birikimli toplam), `from` ve `to` öncesi ve sonrası birikimli toplam, `datum` senin
  satırın (grafiğin eklediği başlangıç ve bitiş sütunlarında `undefined`).

## Prop'lar

- `data`, `x`, `y`, `total` — satırlar ve nasıl okunacakları.
- `start`, `startLabel`, `totals`, `totalLabel` — eklenen başlangıç ve bitiş sütunları.
- `connectors`, `labels`, `horizontal`, `orientation`, `grid`, `yMin`, `yMax`, `marks` — yerleşim.
- `upColor`, `downColor`, `totalColor`, `colors` — renkler.
- `format` — eksen, yazılar, ipucu ve tablo için pipe adı, `[pipe, ...args]` ya da fonksiyon (varsayılan `"number"`).
- `legend` — `true`, `"bottom"` ya da `"right"`: o türü gizleyip gösteren Increase / Decrease / Total öğeleri. Varsayılan
  kapalı.
- `tooltip` — `true` (varsayılan), `false` ya da `(point) => content`. `onSelect` — bir sütuna tıklandı ya da Enter'a basıldı.
- `animate` — `true` (varsayılan; çubuklar sırayla kurulur), `false`, easing adı ya da seçenek nesnesi.
- `title`, `description`, `xLabel`, `yLabel`, `empty`, `width`, `height`, `class`, `export` — erişilebilir ad, veri tablosu
  başlıkları (varsayılan "Step" ve "Change"), veri yok içeriği, boyut ve dışa aktarma düğmeleri.

## Örnek

```tsx
import { WaterfallChart } from "march/charts";

const pnl = [
  { label: "Ciro", value: 120000 },
  { label: "Satış maliyeti", value: -45000 },
  { label: "Brüt kâr", total: true },
  { label: "Pazarlama", value: -18000 },
  { label: "Maaşlar", value: -40000 },
  { label: "Diğer gelir", value: 6000 },
];

export function ProfitBridge() {
  // the end total is added by the chart; the "Brüt kâr" row is a subtotal
  return <WaterfallChart data={pnl} totals="end" totalLabel="Net kâr" format="compact"
    marks={[{ y: 30000, label: "Hedef" }]} title="Kâr köprüsü" />;
}
```

## Erişilebilirlik ve klavye

SVG'nin başlığı ve açıklaması vardır; gizli bir tablo her adımı, değişimini ve birikimli toplamı listeler. Tab grafiğe gider,
← → sütunlar arasında gezer, Enter ya da Space seçer, Escape temizler. İpucu (değişim ve birikimli toplam) klavyedeki
sütunu izler; o sütun odak çerçevesi alır. Artış ve azalış yalnızca renkle değil, etiketin işaretiyle de anlatılır.
`animate={false}` ve azaltılmış hareket çubukları yerinde çizer.

## Sık yapılan hatalar

- Değer olarak birikimli toplam vermek: her satır değişim olmalı, o ana kadarki toplam değil; toplamları grafik kendisi ekler.
- Ara toplamı bir değerle işaretleyip sayılmasını beklemek: `total` alanı doğru olan satır `y`'sini yok sayar.
- Hikâye sıfırın üstünde başlıyorsa `start`'ı unutmak: onsuz ilk adım 0'dan yüzer.
- `marks`'ı `horizontal` ile kullanmak: referans işaretleri yalnızca dikey yerleşimde çizilir.
