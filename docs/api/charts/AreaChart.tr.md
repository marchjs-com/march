`AreaChart`, çizgilerinin altı tabana kadar doldurulmuş bir çizgi grafiğidir. Dolu alan hacmi görünür kılar: günlük
ziyaretçi, kullanılan depolama, kaynağa göre trafik. `stacked` ile seriler üst üste yığılır; üst kenar toplamı, her
bant da onun bir parçasını gösterir. `offset="expand"` ile her x %100'e tamamlanır ve bantlar payları gösterir. Motoru,
prop'ları, hareketi ve klavyesi `LineChart` ile ortaktır; bu sayfa farklı olanlara odaklanır.

## Ne zaman kullanılır

- Alanın büyüklüğünün önemli olduğu zaman içindeki bir miktar ya da zaman içinde bir toplamın parçaları:
  **AreaChart**.
- Tam karşılaştırılacak birkaç çizgi (kesişirler, bir bütünün parçası değillerdir): **LineChart**; dolu alanlar
  birbirini örter.
- Tek bir andaki paylar (zaman içinde değil): **PieChart** ya da yığılmış bir **BarChart**.
- Çok katmanlı, akan ve ortalanmış bir yığın (on yıllar boyunca müzik türleri): `offset="wiggle"` ya da aynı motor
  üzerine kurulu **StreamGraph**.

## Nasıl çalışır

LineChart'taki her şey geçerlidir (sinyal olarak veri, x ekseni algılama, göstergeden seri açıp kapama, yakınlaşma,
`window`, `navigator`, `sync`, LTTB seyreltme, gizli veri tablosu). Farklar:

- Her seri varsayılan olarak `type: "area"`'dır: çizgisinin altında dolu bir şekil. Bir seri yine `type: "line"`
  (alanların üstünde bir hedef çizgisi) ya da `"bar"` olabilir.
- Alan serisi değer eksenine her zaman 0'ı katar (akış ofsetleri hariç); dolgu tabandan başlar.
- **Yığma:** `stacked` ile her eksenin görünen alan serileri `y` sırasıyla yığılır. Her serinin bandı bir öncekinin
  tepesinden kendi değeri kadar yukarı uzanır; yığında negatif değerler 0 sayılır. Göstergeden bir seriyi gizlemek
  boşluğu kapatır: üstteki katmanlar aşağı kayar.
- **Ofsetler** (yalnızca `stacked` ile): `"zero"` (varsayılan) 0'dan yığar; `"expand"` her x'i kendi toplamına böler,
  yığın 0–1'i doldurur ve değer ekseni yüzde olarak biçimlenir; `"silhouette"` yığını 0 etrafında ortalar; `"wiggle"`
  katmanların aşağı yukarı oynamasını en aza indirmek için tabanı kaydırır (akış grafiği). İki akış ofsetinde değer
  ekseni etiketleri gizlenir, çünkü mutlak konumun anlamı yoktur.
- **Hareket:** veri değişince bantlar dönüşür; göstergeden gizlenen seri tabanına çöker, üstteki katmanlar kapanır. İlk
  çizim tabandan yükselir.

## Prop'lar

LineChart'ın tüm prop'ları (`data`, `x`, `y`, `series`, `xType`, `xFormat`, `format`, `y2Format`, `yMin`, `yMax`,
`y2Min`, `y2Max`, `zero`, `xTitle`, `yTitle`, `y2Title`, `grid`, `curve`, `markers`, `connectNulls`, `marks`, `window`,
`navigator`, `sync`, `zoom`, `resetLabel`, `maxPoints`, `animate`, `legend`, `tooltip`, `onSelect`, `title`,
`description`, `xLabel`, `empty`, `colors`, `width`, `height`, `export`, `class`), ayrıca:

- `stacked` — görünen alan serilerini yığar. Varsayılan `false`. Reaktif.
- `offset` — yığın tabanı: `"zero"` (varsayılan), `"expand"` (%100 payları), `"silhouette"` (ortalı) ya da `"wiggle"`
  (akış grafiği). `stacked` olmadan yok sayılır.

Alanlar için genellikle `curve="smooth"` en iyi okunur; veriyi asla aşmaz, bir bant komşusunun altına inmez.

## Olaylar

`onSelect(point)` — tıklamada ya da klavye noktasında Enter / Boşluk'ta. `point.values` o x'teki her serinin kendi
değerini tutar (yığılmış tepeyi değil), `point.datum` senin satırındır.

## Örnek

```tsx
import { AreaChart } from "march/charts";

type Visits = { day: string; web: number; app: number; api: number };

function TrafficBySource(props: { rows: Visits[] }) {
  let $shares = false;
  return <section>
    <label><input type="checkbox" bind:checked={$shares} /> Payları göster</label>
    <AreaChart
      data={props.rows}
      x="day"
      y={["web", "app", "api"]}
      series={{ web: "Web sitesi", app: "Mobil uygulama", api: "API" }}
      stacked
      // switch between totals and percentages; the bands morph between the two
      offset={$shares ? "expand" : "zero"}
      curve="smooth"
      format="compact"
      height={220}
      title="Kaynağa göre ziyaret"
    />
  </section>;
}
```

## Erişilebilirlik ve klavye

LineChart ile aynıdır: `<title>` / `<desc>` taşıyan bir SVG, her değeri içeren görünmez bir tablo, çizime ulaşmak için
Tab, x konumları arasında gezmek için ← → / Home / End / PageUp / PageDown, seçmek için Enter ya da Boşluk,
yakınlaşmayı sıfırlamak için Escape. Gösterge ögeleri `aria-pressed` taşıyan aç/kapa düğmeleridir. Yığılmış renkler yan
yana durur; serileri az (beş ya da daha az) tut ve açık etiketler ver; ipucu o noktadaki her serinin değerini listeler.

## Sık yapılan hatalar

- `offset`'in `stacked` olmadan çalışmasını beklemek: yok sayılır.
- Tek bir toplamın parçası olmayan değerleri yığmak (sıcaklık ve nem): üst kenarın anlamı kalmaz. LineChart ya da
  ikinci eksen kullan.
- Yığında negatif değerler: 0 sayılırlar. Onları ayrı bir çizgi serisi olarak göster.
- İpucunda yığılmış tepeyi serinin değeri sanmak: ipucu her serinin kendi değerini gösterir; üst kenar birikimli
  toplamdır.
- `"wiggle"` kullanıp kullanıcıdan tam değer okumasını beklemek: akış ofsetlerinin anlamlı bir değer ekseni yoktur.
