`FunnelChart`, insanların (ya da siparişlerin, potansiyel müşterilerin, isteklerin) adım adım kaybedildiği bir süreci
gösterir: siteyi ziyaret etti, kaydoldu, sepete ekledi, ödedi. Her aşama, genişliği değeri olan bir şekildir; sırayla
alt alta dizilir, böylece daralma bir bakışta görünür. Aşamalar arasına dönüşümü (önceki aşamanın yüzde kaçı geçti) ve
kaybedilen sayıyı, her aşamanın içine de değerini ve ilk aşamaya oranını yazar. Aşamaların sırası önemliyse ve her
aşama bir öncekinin alt kümesiyse kullan.

## Ne zaman kullanılır

- Her biri (yaklaşık) bir öncekinin alt kümesi olan sıralı aşamalar: **FunnelChart**.
- Birkaç adımda bölünüp birleşen akış: **SankeyChart**.
- Sırası olmayan bütünün parçaları: **PieChart**; bağımsız toplamların düz karşılaştırması: çubuk grafik.
- Bir değerin hedefe göre durumu: **BulletChart** ya da **ProgressRing**.

## Nasıl çalışır

`FunnelChart` bir kez çalışır ve bir öğe döndürür; her prop düz değer ya da sinyal / fonksiyon alır.

- **Veri.** `data`'da akış sırasıyla (üstteki aşama önce) aşama başına bir satır olur. `x` aşama adını okur (varsayılan
  anahtar `"label"`), `y` sayıyı (varsayılan `"value"`). Negatif ya da sayı olmayan değerler 0 sayılır. Aşama adları
  anahtardır; benzersiz tut.
- **Neler hesaplanır.** Gösterilen her aşama için: `share` = değeri / gösterilen ilk aşamanın değeri; `conversion` =
  değeri / önceki aşamanın değeri (ilkinde yok); `dropoff` = önceki − değer. Göstergeden bir aşamayı gizlersen aşamalar
  o olmadan yeniden hesaplanır; oranlar ve dönüşümler kalanlara göre ölçülür.
- **Şekiller.** `shape="funnel"` (varsayılan) alt kenarı bir sonraki aşamanın genişliğine daralan yumuşak yamuklar çizer;
  `"bars"` ortalanmış çubuklar çizer (her birinin arkasında bir önceki aşamanın soluk gölgesiyle; kaybı gösterir);
  `"pyramid"` değere göre dilimlenmiş bir üçgen çizer; ilk aşama tabandadır, her dilimin kalınlığı değeriyle orantılıdır
  (küçük aşamalar yazılarını taşısın diye bir alt sınırla).
- **Yön.** `orientation="vertical"` (varsayılan) yukarıdan aşağı dizer; adlar solda, dönüşümler sağdadır; `"horizontal"`
  soldan sağa gider; adlar üstte, dönüşümler altta olur. `gap` aşamalar arası boşluktur, px (varsayılan 6).
- **Yazılar.** Aşamanın içinde: değer ve oran, noktayla birleşik (`showValue`, `showShare`). Aşamalar arasında: oklu
  dönüşüm ve kaybedilen sayı (`showConversion`, `dropoff`). `names` aşama adlarını gösterir. `label` aşamanın içindeki
  yazının yerine geçer: `label={(p) => ...}` bir yazı döndürür (boş yazı gizler).
- **Renk.** Seçenek vermezsen her aşama paletten bir renk alır. `color="primary"` (tema belirteci ya da CSS rengi) aşama
  aşama solan tek bir ton kullanır (%100'den yaklaşık %42'ye). `colors` aşama başına renk verir (satır sırasına göre) ve
  `color`'a üstündür.
- **Hareket.** İlk çizimde aşamalar 90 ms arayla sırayla dökülür; veri değişince genişlikler biçim değiştirir; kaldırılan
  aşamalar kapanır (`animate`).
- **Boyut.** Genişlik kabı doldurur (ölçülene kadar 560 px), varsayılan yükseklik 300.

## Prop'lar

- `data`, `x`, `y` — veri (yukarıda).
- `shape` — `"funnel"` (varsayılan), `"bars"` ya da `"pyramid"`. `orientation` — `"vertical"` (varsayılan) ya da
  `"horizontal"`.
- `gap`, `names`, `showValue`, `showShare`, `showConversion`, `dropoff` (yazı ve yerleşim anahtarlarının hepsi
  varsayılan olarak açık, `gap` 6).
- `label` — aşamanın içindeki yazı için `(point) => string`.
- `format` — değer biçimi (varsayılan `"number"`); `shareFormat` — ilk aşamaya göre pay (varsayılan yüzde);
  `conversionFormat` — dönüşüm (varsayılan bir ondalıklı yüzde). Her biri boru adı, `[boru, ...arg]` ya da fonksiyon.
- `color`, `colors` — renk.
- `xLabel` / `yLabel` — gizli tablodaki aşama ve değer sütunlarının başlıkları (varsayılan "Stage" ve "Value").
- `tooltip` — `true` (varsayılan: değer, ilkine oran, dönüşüm, kayıp), `false` ya da `(point) => content`.
- `legend` — varsayılan kapalı; `true` her aşama için onu gizleyen bir düğme gösterir.
- `animate`, `title`, `description`, `empty`, `class`, `width`, `height`, `export` — ortak grafik prop'ları.

## Olaylar

- `onSelect(point)` — aşamaya tıklanınca ya da grafik odaktayken Enter / Space'e basılınca. `point`: `index`
  (`data`'daki satır), `position` (gösterilen aşamalar arasındaki yeri), `datum`, `label`, `value`, `share` (0..1),
  `conversion` (0..1; ilkinde `null`) ve `dropoff` (ya da `null`).

## Örnek

```tsx
import { FunnelChart } from "march/charts";

function Checkout() {
  let $shape: "funnel" | "bars" | "pyramid" = "funnel";
  const stages = [
    { step: "Visited", users: 12000 },
    { step: "Signed up", users: 4300 },
    { step: "Added to cart", users: 2100 },
    { step: "Paid", users: 780 },
  ];
  return (
    <div>
      <button on:click={() => ($shape = $shape === "funnel" ? "bars" : "funnel")}>Change shape</button>
      <FunnelChart
        data={stages} x="step" y="users" shape={$shape} color="primary"
        format={["number"]} conversionFormat={["percent", 0]}
        onSelect={(p) => console.log(p.label, p.conversion)}
        title="Checkout funnel"
      />
    </div>
  );
}
```

## Erişilebilirlik ve klavye

SVG `role="img"` taşır, `title` / `description` alır ve odaklanabilir. Ok tuşları, Home / End aşamalar arasında gezer
(araç ipucu takip eder), Enter ya da Space seçer, Escape araç ipucunu gizler. Gizli bir tablo gösterilen her aşama için
Stage, Value, Of first ve Conversion'ı listeler.

## Sık yapılan hatalar

- Sırasız satırlar: huni `data` sırasını izler; vermeden önce akış sırasına diz.
- Büyüyen aşamalar (sonraki aşama bir öncekinden büyük): şekil genişler ve dönüşüm %100'ü aşar; bu genelde aşamaların
  iç içe alt kümeler olmadığını gösterir.
- Farklı ölçekli hunileri şekle bakarak karşılaştırmak: genişlikler her grafiğin kendi en büyük aşamasına görecelidir.
- `color` verip aşama başına `colors`'ın yok sayılacağını beklemek: `colors` girdileri kapsadıkları aşamalarda üstündür.
