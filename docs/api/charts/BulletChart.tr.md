`BulletChart`, tek bir ölçüyü hedefiyle birlikte çok küçük bir alanda gösterir. Kalın çubuk gerçek değerdir (şimdiye
kadarki ciro), onu kesen kısa çizgi hedeftir, isteğe bağlı ince işaret bir karşılaştırmadır (geçen çeyrek), çubuğun
arkasındaki gölgeli bantlar da niteliksel aralıkları ("zayıf", "orta", "iyi") gösterir. Birkaç satırı alt alta koyunca
bir bakışta okunan bir KPI panosu elde edersin: çubuk çizgiyi geçti mi, hangi bantta bitiyor.

## Ne zaman kullanılır

- Bir metriğin hedefe göre ilerlemesi, listede çok sayıda metrik: **BulletChart**.
- Tek bir yüzdeyi halka olarak göstermek: **ProgressRing**. Hedefsiz, aralıksız basit dolu çubuk: **Progress**.
- Aynı ölçünün zamana göre değişimi: **Sparkline** ya da çizgi grafik.
- Birkaç seriyi büyüklüğe göre karşılaştırmak: çubuk grafik.

## Nasıl çalışır

`BulletChart` bir kez çalışır ve bir öğe döndürür; her prop düz değer ya da sinyal / fonksiyon alır.

- **Satırlar.** `data` bir dizi (ya da onu döndüren sinyal / fonksiyon) ya da tek satır için tek bir nesnedir. Her
  satır bir ölçüdür. Alanlar `label`, `subtitle`, `value`, `target`, `previous` ve `ranges` ile okunur (anahtar ya da
  getter; varsayılanlar aynı sözcüklerdir). Eksik ya da sayı olmayan `value` / `target` / `previous` o parçayı
  çizmez. Aynı etikete sahip satırlar kendi içlerinde `#2`, `#3` ekiyle ayrı tutulur.
- **Aralıklar.** `ranges` artan sırada bant uçlarıdır: `[50, 80, 100]` üç bant yapar: 0–50, 50–80, 80–100. Ya her
  satırdan gelir (`"ranges"` anahtarı / getter) ya da tek bir dizi bütün satırlara uygulanır
  (`ranges={[50, 80, 100]}`). Bant adlarını `rangeLabels` verir; tam üç bant varsa varsayılan "Poor", "Satisfactory",
  "Good", değilse "Range 1", "Range 2"… Bir değer, ucu kendisinden küçük olmayan ilk banda aittir (son uçtan büyükse
  son banttır); araç ipucu, veri tablosu ve `onSelect` bunu bildirir. `rangeTone="traffic"` bantları griler yerine
  kötü / uyarı / iyi renkleriyle boyar.
- **Ölçek.** Her satırın kendi ölçeği vardır: `min`'den (varsayılan 0) kendi `max`'ına. `max` yoksa üst uç; aralıkların,
  değerin, hedefin ve öncekinin en büyüğüdür ve güzel bir çentiğe yukarı yuvarlanır. `max` bir sayı ya da satır başına
  bir alan olabilir. `sharedScale` tüm satırlara tek ölçek verir (satırlar aynı birimi paylaşıp karşılaştırılacaksa
  kullan).
- **Yerleşim.** `orientation="horizontal"` (varsayılan) ölçü başına bir satırdır: adlar solda, değer sonda;
  `"vertical"` ölçü başına bir sütundur. Yükseklik varsayılan olarak `satır × rowHeight + 8` (yatay) ya da 260'tır
  (dikey); `rowHeight` varsayılanı 58, `axis` kapalıyken 42, `compact`'ta 26'dır. Genişlik kabı doldurur (ölçülene
  kadar 560 px).
- **Hareket.** Çubuklar dolar, hedefler kayar, aralıklar boyut değiştirir, yeni satırlar sırayla belirir, kaldırılan
  satırlar küçülür (`animate`).

## Prop'lar

- `data`, `label`, `subtitle`, `value`, `target`, `previous`, `ranges`, `rangeLabels`, `rangeTone` — yukarıda anlatıldı.
- `min` / `max` / `sharedScale` — ölçek (yukarıda).
- `orientation` — `"horizontal"` (varsayılan) ya da `"vertical"`.
- `compact` — alt yazısız, çentik yazısız ince satırlar; tablolar ve listeler için.
- `axis` — her ölçek boyunca çentik değerleri (varsayılan `true`, `compact`'ta her zaman kapalı).
- `showValue` — çubuğun yanında biçimlenmiş değer (varsayılan `true`). `names` — satır adları ve alt yazıları
  (varsayılan `true`).
- `rowHeight` — satır başına px.
- `color` — çubuk rengi: bir tema belirteci (`"primary"`, `"success"`, `"brand-blue"`…), bir CSS özel özellik adı
  (`"--my-var"`) ya da herhangi bir CSS rengi. `colors` `[çubuk, hedef, önceki]` sırasındadır; çubuk için `color`
  önceliklidir.
- `format` — çentikler, yazılar, araç ipucu ve tablo için biçimleyici (varsayılan `"number"`).
- `xLabel` — gizli tablodaki ad sütununun başlığı (varsayılan "Measure").
- `tooltip` — `true` (varsayılan), `false` ya da `(point) => content`.
- `legend` — varsayılan kapalı; `true` Value, Target ve Previous için düğmeler gösterir (yalnızca var olan işaretler
  için), düğme o işareti gizler.
- `animate`, `title`, `description`, `empty`, `class`, `width`, `height`, `export` — ortak grafik prop'ları.

## Olaylar

- `onSelect(point)` — satıra tıklanınca ya da grafik odaktayken Enter / Space'e basılınca. `point`: `index`,
  `datum` (senin satırın), `label`, `subtitle`, `value`, `target`, `previous`, `ranges` (artan uçlar) ve `range`
  (bant adı ya da `null`).

## Örnek

```tsx
import { BulletChart } from "march/charts";

function Kpis() {
  let $quarter = 1;
  const rows = () => [
    { label: "Revenue", subtitle: "US$ thousands", value: 270 * $quarter, target: 250, previous: 220 },
    { label: "Gross profit", subtitle: "US$ thousands", value: 160, target: 200, previous: 140 },
    { label: "Net profit", subtitle: "US$ thousands", value: 60, target: 50, previous: 45 },
  ];
  return (
    <div>
      <button on:click={() => ($quarter = $quarter + 0.1)}>Next quarter</button>
      <BulletChart
        data={rows} rangeTone="traffic" ranges={[150, 225, 300]}
        format={(v: number) => v.toLocaleString()}
        onSelect={(p) => console.log(p.label, p.range)}
        title="Quarterly KPIs"
      />
    </div>
  );
}
```

## Erişilebilirlik ve klavye

SVG `role="img"` taşır, `title` / `description` alır ve odaklanabilir. Ok tuşları, Home ve End satırlar arasında
gezer, Enter ya da Space seçer, Escape araç ipucunu gizler; satırın üstüne gelmek araç ipucunu (değer, hedef, önceki,
aralık) açar. Gizli bir tablo her satır için Measure, Value, Target, Previous ve Range'i listeler.

## Sık yapılan hatalar

- `ranges`'ı sırasız vermek: senin için sıralanır, ama `max`'ın ötesinde biten bant kırpılır.
- Bileşendeki `ranges={[…]}` ile satırdaki `ranges` alanının birleşeceğini sanmak: bileşendeki dizi her satır için
  alanın yerini alır. İkisinden birini kullan.
- Farklı ölçekli satırları karşılaştırmak: eşit uzunluktaki çubuklar farklı miktarlar demektir; `sharedScale` ya da tek
  bir `max` kullan.
- Yüzdeleri 0..1 verip `max`'ı 100 yapmak: değerler ve `max` aynı birimde olmalı.
