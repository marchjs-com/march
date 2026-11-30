`LineChart`, nesne satırlarından bir ya da birkaç çizgi çizer: günlük gelir, dakikalık yanıt süresi, saatlik sıcaklık.
Hangi alanın x değeri, hangi alanların seri olduğunu söylersin; eksenleri, çentikleri, renkleri, göstergeyi, araç
ipucunu ve ekran okuyucular için gizli bir veri tablosunu grafik kendisi kurar. SVG'dir, kabının genişliğini doldurur,
bir veri sinyalini animasyonla izler; istersen yakınlaştırma, referans çizgileri, kayan canlı pencere ve aralık
gezgini ekler.

## Ne zaman kullanılır

- Sürekli bir x boyunca (zaman, mesafe, sayı) değişen değer: **LineChart**.
- Aynısı, çizgilerin altı dolu ya da toplamı göstermek için yığılmış: **AreaChart**.
- Tek x ekseninde çubuklar ve çizgiler (çubuk olarak siparişler, ikinci eksende çizgi olarak marj): **ComboChart**.
- Kategorileri karşılaştırmak (ürüne, ülkeye göre): **BarChart**; sıralı bir "ilk N": **BarList**.
- Eksensiz, satır içi küçük bir eğilim (tablo hücresinde ya da KPI'da): **Sparkline**.
- Değerlerin nasıl değiştiği değil, nasıl dağıldığı: **Histogram**.

## Nasıl çalışır

`LineChart` bir kez çalışır ve parçaları türetilmiş değerlere bağlı bir SVG kurar; yeniden çizim yoktur.

- **Veri:** `data` bir dizi, sinyal ya da dizi döndüren bir fonksiyondur. Değişince türetilen her şey (ölçekler,
  çentikler, yollar) güncellenir.
- **x ekseni türü:** x değerlerinden anlaşılır: `Date`'ler ya da ISO tarih metinleri → zaman ekseni, sayılar →
  doğrusal eksen, diğer her şey → sırasıyla kategoriler. Yalnız ilki değil, her x değeri karar verir: tarihler (ya da sayılar)
  arasındaki tek bir metin bütün ekseni kategori ekseni yapar. `xType` birini zorlar.
- **Seriler:** `y` bir anahtar, bir getter, bir `{ key, … }` nesnesi ya da bunların listesidir. Her seri bir palet
  rengi, bir gösterge girdisi (iki ya da daha çok seri varsa gösterilir), bir araç ipucu satırı ve bir tablo sütunu
  alır. Gösterge ögesine tıklamak o seriyi gizler ya da gösterir.
- **Değer ekseni:** geçerli x aralığındaki görünen değerlerden çıkarılır ve düzgün çentiklere yuvarlanır; `yMin` /
  `yMax` uçlarını sabitler, `zero` 0'ı katar. `axis: "right"` olan bir seri sağa ikinci bir değer ekseni ekler.
- **Boyut:** `width` yoksa grafik kabını doldurur ve boyut değişince yeniden çizer. Varsayılan yükseklik 240.
- **Çok nokta:** `maxPoints`'in (varsayılan çizim genişliğinin piksel olarak iki katı) üstünde çizgi LTTB ile
  seyreltilir; tepeler ve dipler korunur.
- **Hareket:** grafik veri uzayında yaşar. Değişimde alanlar ve her nokta, x'e göre eşleşerek hareket motorunda geçiş
  yapar: eklenen canlı veri kayarak gelir, değerler yerinde dönüşür, gizlenen seri tabana çöker. İlk çizim tabandan
  soldan sağa yükselir. Genel hareket hızı, duraklatma ve azaltılmış hareket (grafik atlar) geçerlidir.
- **Etkileşim:** üzerine gelmek en yakın x'te bir artı imleci ve araç ipucu gösterir. `zoom`, çizim üzerinde
  sürükleyerek bir x aralığına yakınlaşmayı sağlar. `sync` aynı adlı grafiklerin artı imlecini bağlar.
- Tüm gözlemciler, geçişler ve dinleyiciler bileşenin sahibine bağlıdır; bileşen kalkınca durur.

## Prop'lar

- `data` — satırlar: dizi, sinyal ya da fonksiyon. `x` — x alanı: bir anahtar ya da `(row, i) => value`. Varsayılan:
  sıra numarası.
- `y` — seriler: bir anahtar, bir getter, `{ key, value?, label?, type?, axis?, curve?, dash?, marker? }` ya da liste.
  Varsayılan `"y"`. Seri başına `value` `key`'den başka bir alanı okur, `axis: "right"` ikinci ekseni kullanır, `dash`
  `"dashed"`, `"dotted"` ya da bir kesik dizisidir.
- `series` — gösterge, ipucu ve tablo etiketleri: `y` ile sıralı liste, `{ key: etiket }` ya da tek etiket.
- `xType` — x ölçeğini zorlamak için `"time"`, `"linear"` ya da `"band"`.
- `xFormat`, `format`, `y2Format` — x etiketlerinin, sol değerlerin, sağ değerlerin biçimi: pipe adı (`"money"`,
  `"percent"`, `"compact"`), `[pipe, ...args]` (`["money", "TRY"]`) ya da fonksiyon. Varsayılan `"number"`; zaman
  eksenleri aralığa uygun bir tarih biçimi seçer.
- `yMin`, `yMax`, `y2Min`, `y2Max`, `zero` — değer ekseni aralıkları.
- `xTitle`, `yTitle`, `y2Title` — eksen başlıkları. `xLabel` — veri tablosunda x sütununun başlığı.
- `grid` — `true` (yatay çizgiler, varsayılan), `false`, `"x"` (yalnız dikey) ya da `"both"`.
- `curve` — `"linear"` (varsayılan), `"smooth"` (monoton: veriyi asla aşmaz), `"step"`, `"step-before"`,
  `"step-after"`.
- `markers` — nokta işaretleri: `true` (daire), `"circle"`, `"square"`, `"diamond"`, `"triangle"` ya da `"auto"`
  (yalnızca nokta az olunca).
- `connectNulls` — `null` değerlerin üstünden çizer. Varsayılan `false`: eksik değer boşluk bırakır.
- `marks` — referans çizgileri, bantlar ve notlar: `{ y: 100 }`, `{ y: [a, b] }`, `{ y: "average" | "median" | "min" |
  "max", series }`, `{ x }`, `{ x: [from, to] }`, `{ at: [x, y] }`; her biri `label`, `color` (tema belirteci), `dash`,
  `axis`, `class` alabilir.
- `window` — canlı veri: veri büyürken son N satırı (`window={100}` ya da `{ last: 100 }`) ya da bir zaman aralığını
  (`{ ms: 60_000 }`) gösterir. x değerlerinin artan sırada olması gerekir.
- `navigator` — grafiğin altında aralık gezgini (`true` ya da px yüksekliği).
- `sync` — grup adı; aynı adlı grafikler artı imleci konumunu paylaşır.
- `zoom` — yakınlaşmak için çizim üzerinde sürükle; çift tıklama, Escape ya da sıfırlama düğmesi sıfırlar.
  `resetLabel` — düğme metni (varsayılan "Reset zoom").
- `maxPoints` — seyreltme eşiği.
- `animate` — `true` (varsayılan yay), `false`, bir easing adı, `{ duration, easing, stagger, delay, enter, update,
  exit }` ya da seri başına bir fonksiyon.
- `legend` — `true`, `false`, `"bottom"`, `"right"`. `tooltip` — `true` (varsayılan), `false` ya da
  `(point) => içerik`.
- `title` (SVG başlığı ve tablo başlığı, varsayılan "Chart"), `description`, `empty` (veri yokken içerik, varsayılan
  "No data"), `colors` (seri başına CSS renkleri), `width`, `height`, `export` (PNG, SVG ve CSV düğmeleri için `true`
  ya da liste / seçenek nesnesi), `class`.

## Olaylar

`onSelect(point)` — çizime tıklanınca ya da klavye noktasında Enter / Boşluk'a basılınca çağrılır. `point`,
`{ index, datum, x, label, values, series, y }`'dir: `datum` senin satırın, `values` o x'teki her serinin değeri.

## Örnek

```tsx
import { LineChart } from "march/charts";

type Day = { day: string; income: number; spend: number };

function Cashflow(props: { days: Day[]; openDay: (d: Day) => void }) {
  return <LineChart
    data={props.days}
    x="day"                                   // ISO dates: a time axis
    y={["income", { key: "spend", dash: "dashed" }]}
    series={{ income: "Gelir", spend: "Harcama" }}
    format={["money", "TRY"]}
    curve="smooth"
    markers="auto"
    zoom
    title="Gelir ve harcama"
    marks={[{ y: 5000, label: "Hedef", color: "success" }, { y: "average", series: "spend" }]}
    onSelect={(p) => p.datum && props.openDay(p.datum as Day)}
  />;
}

// live data: keep the last minute, link the crosshair with a second chart
<LineChart data={$ticks} x="t" y="price" window={{ ms: 60_000 }} navigator sync="market" animate="out" />
```

## Erişilebilirlik ve klavye

SVG bir `<title>` ve `<desc>` taşır; görünmez bir tablo her satırı ve seriyi listeler, böylece ekran okuyucu resim
değil sayıları alır. Tab çizime ulaşır; ← → (ve ↑ ↓) noktalar arasında gezer, PageUp / PageDown aralığın onda biri
kadar atlar, Home / End uçlara gider, Enter ya da Boşluk seçer, Escape yakınlaşmayı sıfırlar ve ipucunu gizler. İpucu
klavye noktasını izler. Gösterge ögeleri `aria-pressed` taşıyan aç/kapa düğmeleridir; gezginin tutamaçları
kaydırıcıdır.

## Sık yapılan hatalar

- Tarihleri `"01/03/2026"` metni olarak vermek: ISO değildir, eksen kategoriye döner. `Date` ya da ISO metni
  (`"2026-03-01"`) ver.
- x olarak epoch milisaniye (`Date.now()`): sayılar ham sayılı doğrusal eksen verir. `Date` kullan ya da
  `xType="time"` yaz.
- `window` ile sırasız x değerleri: pencere yalnızca artan x'te uygulanır. Önce sırala.
- `data`'yı yerinde değiştirmek (`$rows.push(r)`): grafiğin görmesi için yeni bir dizi ata.
- `yMin={3}` ile tam 3 beklemek: eksen yine düzgün çentiklere dışa doğru yuvarlanır.
- Aralıkları çok farklı serileri tek eksende çizmek: ikincisini `axis: "right"`'a koy.
- `colors`'a tema belirteci vermek: CSS rengi alır (`"#e11d48"`, `"var(--m-chart-3)"`); belirteçler `marks`'a gider.
