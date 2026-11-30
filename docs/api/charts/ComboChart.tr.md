`ComboChart`, aynı x ekseninde çubuklar ve çizgiler çizer; genellikle sağda ikinci bir değer ekseniyle: aylık
siparişler çubuk, kâr marjı çizgi; yağış çubuk, sıcaklık çizgi; oturumlar çubuk, dönüşüm oranı yüzde ekseninde. Her
seri ne olduğunu (`type`) ve hangi ekseni kullandığını (`axis`) söyler. `LineChart` ile aynı motordur (sinyal olarak
veri, gösterge, ipucu, yakınlaşma, referans işaretleri, gizli veri tablosu); yalnızca aksi söylenmedikçe seriler
çubuk olacak şekilde kuruludur.

## Ne zaman kullanılır

- Aynı x üzerinde türü ve ölçeği farklı iki ölçü: **ComboChart**.
- Kategoriye göre yalnızca çubuklar, gruplu ya da yığılmış: **BarChart** (değer etiketleri ve yatay çubukları var).
- Yalnızca çizgiler (ya da alanlar): **LineChart** / **AreaChart**.
- Birimleri farklı iki çizgi: bir serisi `axis: "right"`'ta olan LineChart yeterlidir.

## Nasıl çalışır

- **Seri türleri:** ComboChart'ta `type`'ı olmayan seri **çubuk** çizilir. Diğerlerine `type: "line"` (ya da
  `"area"`) ver. Her seri ayrıca `curve`, `dash` ve `marker` belirleyebilir.
- **Eksenler:** seriler `axis: "right"` demedikçe sol ekseni kullanır. Görünen bir seri sağa geçer geçmez orada kendi
  aralığı (`y2Min`, `y2Max`), biçimi (`y2Format`, varsayılanı `format`) ve başlığı (`y2Title`) olan ikinci bir değer
  ekseni çıkar. Çubuk serileri eksenlerine her zaman 0'ı katar.
- **x ekseninde çubuklar:** çubuk serisi varsa ilk ve son çubuk kesilmesin diye x alanı iki yandan yarım yuva
  genişletilir. Zaman ya da sayı ekseninde yuva, x değerleri arasındaki en küçük aralıktır; birden çok çubuk serisi bir
  yuvada yan yana durur.
- **Hareket:** ilk çizimde çubuklar tabandan büyür, çizgiler yükselir; ikisi de yeni veriye dönüşür. Hepsi hareket
  motorunda çalışır (genel hız ve azaltılmış hareket geçerli).
- Gösterge ögeleri serileri açıp kapatır; sağ eksendeki tek seriyi gizlemek sağ ekseni kaldırır.

## Prop'lar

LineChart'ın tüm prop'ları: `data`, `x`, `y`, `series`, `xType`, `xFormat`, `format`, `y2Format`, `yMin`, `yMax`,
`y2Min`, `y2Max`, `zero`, `xTitle`, `yTitle`, `y2Title`, `grid`, `curve`, `markers`, `connectNulls`, `marks`, `window`,
`navigator`, `sync`, `zoom`, `resetLabel`, `maxPoints`, `animate`, `legend`, `tooltip`, `onSelect`, `title`,
`description`, `xLabel`, `empty`, `colors`, `width`, `height`, `export`, `class`. AreaChart'ın `stacked` / `offset`
prop'ları kabul edilir ama yalnızca `area` serilerini yığar.

Burada en önemli seri seçenekleri, `y` içinde:

- `{ key, type: "bar" | "line" | "area" }` — serinin nasıl çizileceği. Varsayılan `"bar"`.
- `{ key, axis: "left" | "right" }` — hangi değer ekseni. Varsayılan `"left"`.
- `{ key, value }` — `key`'den farklı bir alanı (ya da bir getter'ı) oku.
- `{ key, label }` — gösterge / ipucu etiketi (ya da `series` kullan).
- `{ key, curve, dash, marker }` — bir çizgi serisinin görünümü.

## Olaylar

`onSelect(point)` — çizime tıklanınca ya da klavye noktasında Enter / Boşluk'ta. `point.values` o x'teki her görünen
serinin değerini, `point.datum` senin satırını taşır.

## Örnek

```tsx
import { ComboChart } from "march/charts";

type Month = { month: string; orders: number; margin: number; target: number };

function SalesOverview(props: { months: Month[] }) {
  return <ComboChart
    data={props.months}
    x="month"                                    // text: a category axis
    y={[
      { key: "orders", label: "Sipariş" },       // bars (the default type here)
      { key: "margin", label: "Marj", type: "line", axis: "right", curve: "smooth", marker: true },
      { key: "target", label: "Marj hedefi", type: "line", axis: "right", dash: "dashed" },
    ]}
    format="compact"
    y2Format="percent"
    y2Min={0}
    yTitle="Sipariş"
    y2Title="Marj"
    height={280}
    title="Aylık sipariş ve marj"
  />;
}
```

## Erişilebilirlik ve klavye

LineChart ile aynıdır: SVG bir `<title>` ve `<desc>` taşır, görünmez bir tablo her serinin her değerini listeler, Tab
çizime ulaşır, ← → (↑ ↓) x konumları arasında gezer, PageUp / PageDown onda bir atlar, Home / End uçlara gider, Enter
ya da Boşluk seçer, Escape yakınlaşmayı sıfırlar. Gösterge ögeleri `aria-pressed` taşıyan aç/kapa düğmeleridir. İki
ekseni de adlandır (`yTitle`, `y2Title`): iki ölçek varken okuyucu hangi sayının hangi eksene ait olduğunu bilmelidir.

## Sık yapılan hatalar

- `type: "line"`'ı unutmak: ComboChart'ta türü olmayan her seri çubuktur.
- Yüzde serisini sayılarla birlikte sola koymak: tabana yapışık düz bir çizgi olur. `axis: "right"` ve
  `y2Format="percent"` kullan.
- Hiç `axis: "right"` serisi yokken `y2Format` vermek: biçimlenecek sağ eksen yoktur.
- `labels` (çubuk üstü değer etiketleri) beklemek: o bir BarChart prop'udur; ComboChart değerleri ipucunda gösterir.
- Çok sayıda çubuk serisi: x başına tek yuvayı paylaşırlar ve incelirler. İki ya da üç, işe yarar sınırdır.
