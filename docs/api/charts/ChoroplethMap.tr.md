`ChoroplethMap`, bir haritanın bölgelerini bir sayıya göre boyar: değeri yüksek iller daha koyu olur, verisi olmayan
bölgeler taranır. İl başına işsizliği, bölge başına satışı, ilçe başına oyları göstermek için kullanılır. Türkiye'nin
hazır haritasıyla (81 il ya da 7 coğrafi bölge) gelir, SVG yolları ya da GeoJSON olarak verdiğin her haritayı da
çizebilir. Renk açıklaması, araç ipucu, isteğe bağlı etiketler, yakınlaştırma ve kaydırma, klavye gezintisi ve gizli bir
veri tablosu içerir.

## Ne zaman kullanılır

- Haritada alan başına bir değer: **ChoroplethMap**.
- Coğrafyası olmayan kategori başına değerler: çubuk grafik; iki kategorik boyut için **Heatmap**.
- Koordinattaki tekil noktalar (mağazalar, olaylar): choropleth değil, boylam / enlemli bir ScatterChart.
- Başka bir ülkenin haritası: `shapes` ver (SVG yolları ya da GeoJSON).

## Nasıl çalışır

`ChoroplethMap` bir kez çalışır ve bir öğe döndürür; her prop düz değer ya da sinyal / fonksiyon alır.

- **Şekiller.** `shapes` yoksa grafik `map="turkey"` (varsayılan) ya da `"turkey-regions"` çizer. Türkiye verisi
  ilk gerektiğinde yüklenen ayrı bir parçadır (bu sırada iskelet görünür); kendi `shapes`'ini çizen bir sayfa onu hiç
  indirmez. `shapes` ile `[{ id, name, d, cx?, cy? }]` verirsin (`d` bir SVG yolu, `cx` / `cy` etiket noktası) ve
  yanına `viewBox` (`[genişlik, yükseklik]` ya da `[x, y, genişlik, yükseklik]`; varsayılan şekillerin sınırları),
  ya da Polygon / MultiPolygon özellikli bir GeoJSON `FeatureCollection`; o senin için izdüşürülür (bkz. `projectGeo`).
- **Satırları bölgelere eşleme.** `data`'da bölge başına bir satır olur. `id`, satırın hangi bölgeyi anlattığını okur
  (varsayılan anahtar `"id"`), `value` sayıyı okur (varsayılan `"value"`). Satır bir şekille kimliğiyle, plaka koduyla
  (`34`, `"34"`, `"034"`) ya da adıyla eşleşir; büyük/küçük harf, aksan, noktalama ve Türkçe noktalı / noktasız i
  önemsenmez (`"Istanbul"`, `"İstanbul"`, `"istanbul"` aynıdır; bkz. `regionKey`). Hiçbir şeye uymayan satırlar yok
  sayılır; satırı olmayan şekiller verisiz görünümü alır. Bölge haritası `"marmara"`, `"aegean"`, `"black-sea"` gibi
  kimlikleri ya da Türkçe adları eşler.
- **Renk.** Değerler `min`'den `max`'a (varsayılan: verinin en küçüğü ve en büyüğü) `colorScale` üzerinden renge
  dönüşür: `"sequential"` (varsayılan; vurgu renginin soluk tonundan koyusuna), `"diverging"` (bir merkez olan `mid`
  etrafında iki ton; merkezin altında ve üstünde değerler için) ya da kendi iki üç rengin (CSS rengi ya da
  `"brand-blue"` gibi tema belirteci). İki ya da daha fazla girdili `colors` de renk duraklarını tanımlar. Renkler OKLab
  uzayında karıştırılır; geçişler düzgün kalır.
- **Sınıflar.** `bins={5}` alanı 5 eşit sınıfa böler; `bins={[10, 25, 50]}` eşik verir (dört sınıf). Açıklama bu
  durumda sınıfları düğme olarak gösterir: birine tıklamak o sınıfın dışındaki bölgeleri soluklaştırır. `bins` yoksa
  açıklama, en küçük ve en büyük değerli bir renk geçişi çubuğudur.
- **Etiketler.** `labels` her bölgeye adı (`true` ya da `"name"`), değeri (`"value"`) ya da `(point) => text`'in
  döndürdüğünü yazar; bölge çok küçükse etiket gizlenir.
- **Odak ve yakınlaştırma.** `focus={["istanbul", 34]}` görünümü o bölgelere sığdırır, değişince kayarak geçer.
  `zoom` (varsayılan `true`) ile Ctrl ya da ⌘ + tekerlek (ya da iki parmak) yakınlaştırır, sürükleme kaydırır,
  + / − / sıfırla düğmeleri aynısını yapar; klavyede `+`, `-`, `0` çalışır.
- **Hareket.** İlk çizimde bölgeler batıdan doğuya bir dalgayla boyanır; veri değişince renkler yeni değere geçer;
  giden bölgeler söner (`animate`).
- **Boyut.** Genişlik kabı doldurur (ölçülene kadar 640 px); `height` verilmezse yükseklik haritanın en-boy oranını izler.

## Prop'lar

- `data`, `id`, `value` — veri (yukarıda). `map`, `shapes`, `viewBox` — geometri.
- `colorScale`, `colors`, `bins`, `min`, `max`, `mid` — renk. `noData` verisi olmayan bölgelerin dolgusudur: CSS rengi
  ya da belirteç (varsayılan açık bir tarama).
- `labels`, `focus`, `zoom` — yukarıdaki gibi.
- `format` — araç ipucu, etiketler, açıklama ve tablo için değer biçimi (varsayılan `"number"`).
- `xLabel` — gizli tablodaki bölge sütunu başlığı (varsayılan "Region"); `yLabel` — araç ipucu ve tablodaki değerin
  adı (varsayılan "Value").
- `tooltip` — `true` (varsayılan), `false` ya da `(point) => content`.
- `legend` — varsayılan olarak görünür; `false` gizler, `"right"` haritanın yanına koyar.
- `animate`, `title`, `description`, `empty`, `class`, `width`, `height`, `export` — ortak grafik prop'ları.

## Olaylar

- `onSelect(point)` — bölgeye tıklanınca ya da etkin bölgede Enter / Space'e basılınca. Bölge Escape'e kadar vurgulu
  kalır. `point`: `index`, `id`, `name`, `value` (ya da `null`), `label` (biçimlenmiş değer; boşsa "—"), `bin` (sınıf
  sırası; veri yoksa `-1`), `datum` (senin satırın) ve `shape` (şekil nesnesi).

## Örnek

```tsx
import { ChoroplethMap } from "march/charts";

function Unemployment() {
  let $year = 2024;
  // One row per province: the plate code, the name or the id all work
  const rows = () => [
    { city: "İstanbul", rate: $year === 2024 ? 9.1 : 10.4 },
    { city: "Ankara", rate: 11.2 },
    { city: "İzmir", rate: 13.6 },
    { city: "Diyarbakır", rate: 17.9 },
  ];
  return (
    <div>
      <button on:click={() => ($year = $year === 2024 ? 2023 : 2024)}>Switch year</button>
      <ChoroplethMap
        data={rows} id="city" value="rate" bins={[10, 14]} labels="name"
        format={(v: number) => `${v}%`} yLabel="Unemployment" focus={["istanbul", "ankara", "izmir"]}
        onSelect={(p) => console.log(p.name, p.value)}
        title="Unemployment by province"
      />
    </div>
  );
}
```

## Erişilebilirlik ve klavye

SVG `role="img"` taşır, `title` ve `description` alır ve odaklanabilir. Ok tuşları o yöndeki en yakın bölgeye atlar,
Enter ya da Space seçer, Escape etkin bölgeyi ve seçimi temizler, `+` / `-` / `0` yakınlaştırır. Gizli bir tablo her
bölgeyi değeriyle listeler; yakınlaştırma düğmelerinin ve sınıf düğmelerinin etiketleri vardır.

## Sık yapılan hatalar

- `id`'si hiçbir şekil adına ya da koduna uymayan satırlar (yazım hataları): sessizce yok sayılır, bölge boş görünür.
  Araç ipucuyla kontrol et ya da plaka kodu kullan.
- Çok farklı büyüklükteki alanlar için mutlak sayı kullanmak: en büyük iller hep "daha koyu" görünür; oran ya da kişi
  başına değer haritala.
- `shapes`'i `viewBox`'sız verip sabit bir izdüşüm beklemek: kutu varsayılan olarak şekillerin sınırlarıdır.
- Tekerlekle yakınlaştırmanın Ctrl / ⌘ gerektirdiğini unutmak (sayfa kaydırılabilsin diye).
