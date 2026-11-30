`BarChart`, kategoriler arasındaki miktarları çubuklarla karşılaştırır: hafta günlerine göre satış, dile göre kullanıcı,
ekibe göre talep. Tek seri her kategori için bir çubuk verir; birden çok seri yan yana (gruplu) ya da üst üste
(`stacked`) durur; `horizontal` çubukları yatırır, uzun kategori adlarına uyar. Veri bir sinyal olabilir: değişince
çubuklar yeni boylarına kayar, yeni kategoriler tabandan büyüyerek gelir, kaldırılanlar çökerek gider. Eksenler,
gösterge, ipucu, değer etiketleri ve gizli bir veri tablosu da onunla gelir.

## Ne zaman kullanılır

- Kategori başına miktarlar (birkaç tane ile birkaç düzine kategori): **BarChart**.
- Etiketli ve değerli, eksensiz sıralı bir "ilk N" listesi: **BarList** (daha hafif, telefonda okunaklı).
- Zaman ya da sürekli bir x boyunca değerler: **LineChart** / **AreaChart**; çubuk ve çizgi bir arada: **ComboChart**.
- Tek bir bütünün payları: yığılmış bir BarChart ya da az sayıda parça için **PieChart**.
- Ham değerlerin dağılımı: **Histogram** (değerleri senin yerine kutulara ayırır).

## Nasıl çalışır

`BarChart` bir kez çalışır ve bir SVG kurar. Çubuklar anahtarlı bir listedir (`kategori|seri`): her çubuğun konumu ve
boyu türetilmiş değerlerdir; veri değişince yalnızca geometrisi değişen çubukların öznitelikleri yazılır.

- **Kategoriler** `x`'ten (anahtar ya da getter; varsayılan satır sırası) satır sırasıyla gelir. Her zaman bir bant
  ölçeğidir: sayılar ya da tarihler etiket olarak ele alınır.
- **Seriler** `y`'den (anahtar, getter ya da liste) gelir; `series` onları adlandırır. İki ya da daha çok seri varsa
  gösterge çıkar; ögeleri serileri açıp kapatır.
- **Değer ekseni:** 0'dan en büyük (ve varsa en küçük negatif) değere ya da en büyük yığılmış toplama uzanır, düzgün
  çentiklere yuvarlanır. `yMin` / `yMax` uçlarını sabitler. Negatif değerler sıfır çizgisinin altına iner (yığında
  negatifler aşağı doğru yığılır).
- **Yerleşim:** varsayılan dikey çubuklar; `horizontal` (ya da `orientation="horizontal"`) kategorileri y eksenine
  koyar. Sığmayan kategori etiketleri seyreltilir.
- **Boyut:** `width` verilmezse kabın genişliğini doldurur; varsayılan yükseklik 260.
- **Hareket:** çubuklar tabandan büyür (`stagger` ile kategori kategori), yeni değerlere kayar ve kaldırılmadan önce
  çöker; değer etiketleri çubuk uçlarıyla birlikte gider. Hareket motorunun saatinde çalışır: genel hız, duraklatma ve
  azaltılmış hareket geçerlidir.

## Prop'lar

- `data` — satırlar: dizi, sinyal ya da dizi döndüren fonksiyon.
- `x` — kategori: bir anahtar ya da `(row, i) => value`. Varsayılan: sıra numarası.
- `y` — bir seri anahtarı ya da getter'ı ya da bunların listesi. Varsayılan `"y"`.
- `series` — seri etiketleri: `y` ile sıralı liste, `{ key: etiket }` ya da tek etiket.
- `stacked` — görünen serileri kategori başına tek çubukta yığar.
- `horizontal` / `orientation` — kategoriler y ekseninde, çubuklar sağa uzar (varsayılan `"vertical"`).
- `labels` — çubuklarda değer etiketleri: `true` / `"outside"` (ucun ötesinde), `"inside"` (çubuğun içinde) ya da
  `false` (varsayılan).
- `marks` — değer ekseninde referans çizgileri, bantlar ve istatistikler (dikey çubuklar): `{ y: 100 }`,
  `{ y: [a, b] }`, `{ y: "average", series }`, `{ x: ["Mar", "May"] }`; `label`, `color` (tema belirteci), `dash` ile.
- `xFormat` / `format` — kategori etiketlerinin ve değerlerin biçimi: pipe adı, `[pipe, ...args]` ya da fonksiyon.
  `format` varsayılanı `"number"`.
- `yMin` / `yMax` — değer ekseni aralığı (yine düzgün çentiklere yuvarlanır).
- `grid` — değer ekseni boyunca ızgara çizgileri. Varsayılan `true`.
- `animate` — `true` (varsayılan yay), `false`, bir easing adı, `{ duration, easing, stagger, delay, enter, update,
  exit }` ya da `({ index, key, phase }) => …`.
- `legend` — `true`, `false`, `"bottom"` ya da `"right"`; varsayılan olarak iki ya da daha çok seride gösterilir.
- `tooltip` — `true` (varsayılan), `false` ya da `(point) => içerik`.
- `title` (varsayılan "Chart"), `description`, `xLabel` (kategori sütununun tablo başlığı), `empty` (varsayılan "No
  data"), `colors` (seri başına CSS renkleri), `width`, `height`, `export`, `class`.

## Olaylar

`onSelect(point)` — bir kategoriye tıklama ya da klavyedekinde Enter / Boşluk. `point`,
`{ index, datum, x, label, values, series, y }`'dir: `datum` senin satırın, `values` oradaki her serinin değeri.

## Örnek

```tsx
import { BarChart } from "march/charts";

type Week = { day: string; shop: number; online: number };

function WeeklySales(props: { week: Week[]; openDay: (d: Week) => void }) {
  let $stacked = false;
  return <section>
    <button on:click={() => { $stacked = !$stacked; }}>{$stacked ? "Grupla" : "Yığ"}</button>
    <BarChart
      data={props.week}
      x="day"
      y={["shop", "online"]}
      series={{ shop: "Mağaza", online: "Çevrim içi" }}
      stacked={$stacked}                // bars glide between grouped and stacked
      format={["money", "TRY"]}
      labels={$stacked ? false : "outside"}
      marks={[{ y: "average", series: "online", label: "Çevrim içi ort." }]}
      title="Haftalık satış"
      onSelect={(p) => p.datum && props.openDay(p.datum as Week)}
    />
  </section>;
}

// long names read better lying down
<BarChart data={langs} x="name" y="users" horizontal legend={false} height={320} />
```

## Erişilebilirlik ve klavye

SVG bir `<title>` ve `<desc>` taşır; görünmez bir veri tablosu her değeri içerir, böylece ekran okuyucu sayıları alır.
Tab çizime ulaşır; ← → (ayrıca ↑ ↓) kategoriler arasında gezer, PageUp / PageDown onda bir atlar, Home / End ilkine /
sonuncusuna gider, Enter ya da Boşluk seçer; ipucu klavyeyi izler. Gösterge ögeleri `aria-pressed` taşıyan aç/kapa
düğmeleridir. Baskıda serileri ayırmak için yalnızca renge güvenme: göstergeyi ve etiketleri koru.

## Sık yapılan hatalar

- `x`'teki tarihler için zaman ekseni beklemek: kategoriler etikettir; çok sayıda tarih için LineChart ya da
  ComboChart kullan.
- Dikey grafikte onlarca kategori: etiketler seyrelir, çubuklar incelir. `horizontal`, BarList ya da önce toplama
  kullan.
- Tek bir toplamın parçası olmayan serileri yığmak: yığılmış boyun anlamı kalmaz.
- Yatay grafikte `marks`: referans işaretleri dikey çubuklar için çizilir.
- `data`'yı yerinde değiştirmek: çubukların yeni değerlere kayması için yeni bir dizi ata.
