`SankeyChart`, bir miktarın birkaç aşamadan geçerek bazı yerlerden başka yerlere nasıl aktığını gösterir: kaynaklardan
kullanımlara enerji, gelirden kategorilere bütçe, kanallardan sayfalara ve sonuçlara ziyaretçiler. Düğümler sütunlar
halinde dizilir; bağlantılar aralarındaki *genişliği* miktar olan şeritlerdir. Bir düğüm, içeri girenle çıkandan büyüğü
kadar yüksektir. Geniş şerit büyük akış demek olduğundan ana yollar, bölünmeler ve kayıplar bir bakışta görünür.

## Ne zaman kullanılır

- Aşamalar ya da kategoriler arasında hareket eden, yolda bölünüp birleşen miktarlar: **SankeyChart**.
- Tek bir kümenin üyeleri arasında çoktan çoğa akışlar (her üye gönderip alabilir): **ChordChart**.
- Her biri bir öncekinin alt kümesi olan adımlar (dönüşüm): **FunnelChart**.
- Miktarı olmayan ilişkiler: **NetworkGraph**; düz toplamlar: çubuk grafik.

## Nasıl çalışır

`SankeyChart` bir kez çalışır ve bir öğe döndürür; her prop düz değer ya da sinyal / fonksiyon alır.

- **Bağlantılar.** `links`, `{ source, target, value }` akışlarının listesidir: `source` ve `target` (varsayılan
  anahtarlar) düğüm kimlikleri, `value` (varsayılan anahtar `"value"`) miktardır. Değeri 0 ya da altında olan,
  bir düğümden kendisine giden ve uçları gizli olan bağlantılar yok sayılır. Aynı çift arasındaki iki bağlantı ayrı şerit
  olarak kalır.
- **Düğümler.** `nodes` isteğe bağlıdır: kimlik (`nodeId`, varsayılan anahtar `"id"`) ve etiket (`nodeLabel`, varsayılan
  `label`, sonra `name`, sonra kimlik) taşıyan satırlar. Yalnızca `links`'te geçen kimlikler, kimliğin kendisi etiket
  olarak otomatik eklenir. Daha güzel etiketler vermek ya da renk sırasını sabitlemek için `nodes` kullan (bir düğümün
  rengi `nodes` listesindeki, sonra `links`'te ilk görünme sırasındaki yerini izler).
- **Sütunlar.** Bir düğümün sütunu, bir kaynaktan en uzun yolu belirler. `align`, çıkışı olmayan düğümlerin nereye
  gideceğine karar verir: `"justify"` (varsayılan; son sütunda dururlar), `"left"` (derinlikleri kadar sola), `"right"`
  ya da `"center"`. Döngüler yerleşimi çökertmez ama sütunları daha az anlamlı kılar.
- **Boyutlar.** Yükseklik ölçeği, en yoğun sütun yüksekliğe sığacak biçimde seçilir; düğümler arasında `nodePadding` px
  (varsayılan 14) boşluk kalır; `nodeWidth` (varsayılan 14 px) düğüm genişliğidir. Bir düğümün değeri, giren ve çıkan
  toplamlardan büyüğüdür; adından sonra gösterilir (`valueLabels`).
- **Sıra.** Bir sütunun düğümleri, kesişmeleri azaltmak için `iterations` gevşetme geçişiyle (varsayılan 6) yeniden
  sıralanır; `iterations={0}` giriş sırasını korur.
- **Renk.** `linkColor`: `"gradient"` (varsayılan; kaynağın renginden hedefinkine), `"source"`, `"target"` ya da
  `"neutral"`. `colors` yukarıdaki sırayla düğüm başına bir renk verir.
- **Üstüne gelme.** Bir düğümün üstüne gelmek akışlarını yakar; bir şeridin üstüne gelmek o bağlantıyı ve iki ucunu yakar.
- **Etiketler.** `labels` (varsayılan `true`) düğümün adını yanına yazar: grafiğin sol yarısındaki düğümlerin sağına,
  diğerlerinin soluna; etiketler resmin içinde kalır.
- **Gösterge.** Varsayılan kapalı; `legend` düğümleri listeler; birini gizlemek onu ve bağlantılarını kaldırır.
- **Hareket.** Şeritler kaynaklarından çizilerek girer, düğümler kayarak gelir, değerler biçim değiştirir (`animate`).

## Prop'lar

- `links`, `nodes`, `source`, `target`, `value`, `nodeId`, `nodeLabel` — veri.
- `align`, `nodeWidth`, `nodePadding`, `iterations`, `linkColor`, `labels`, `valueLabels` — yerleşim ve görünüm.
- `format` — etiketler, araç ipucu ve tablo için değer biçimi (varsayılan `"number"`).
- `tableLabels` — gizli tablonun başlıkları: `{ source, target, value }`.
- `tooltip` — `true` (varsayılan), `false` ya da `(point) => content`.
- `legend`, `colors`, `animate`, `title`, `description`, `empty`, `class`, `width` (ölçülene kadar 640), `height`
  (varsayılan 320), `export` — ortak grafik prop'ları.

## Olaylar

- `onSelect(point)` — düğüme ya da şeride tıklanınca ya da odaktakinde Enter / Space'e basılınca. `point.kind`
  `"node"` ya da `"link"` olur; ayrıca `key`, `label`, `value` (düğümde büyük olan toplam, bağlantıda değeri), `incoming`,
  `outgoing`, `datum` (düğüm satırı ya da bağlantı satırı); bağlantıda ek olarak `source` ve `target` etiketleri.

## Örnek

```tsx
import { SankeyChart } from "march/charts";

function Budget() {
  let $month = 1;
  const flows = () => [
    { from: "Salary", to: "Income", amount: 3200 },
    { from: "Freelance", to: "Income", amount: 600 * $month },
    { from: "Income", to: "Housing", amount: 1400 },
    { from: "Income", to: "Food", amount: 700 },
    { from: "Income", to: "Savings", amount: 700 + 600 * $month },
    { from: "Savings", to: "Emergency fund", amount: 400 },
    { from: "Savings", to: "Investments", amount: 300 + 600 * $month },
  ];
  return (
    <div>
      <button on:click={() => ($month = $month + 1)}>Next month</button>
      <SankeyChart
        links={flows} source="from" target="to" value="amount" height={340}
        format={["money", "USD", 0]} linkColor="gradient"
        onSelect={(p) => console.log(p.kind, p.label, p.value)}
        title="Where the money goes"
      />
    </div>
  );
}
```

## Erişilebilirlik ve klavye

SVG `role="img"` taşır, `title` / `description` alır ve odaklanabilir. Ok tuşları, Home / End ve PageUp / PageDown önce
düğümlerde sonra bağlantılarda gezer (araç ipucu ve yanan akış takip eder), Enter ya da Space seçer, Escape temizler.
Gizli bir tablo her bağlantıyı listeler (Source, Target, Value); diyagramın sadık metin biçimi budur.

## Sık yapılan hatalar

- Toplamı tutmayan akışlar (bir düğüm aldığından fazlasını gönderiyor): düğüm büyük tarafı alır, küçük tarafta boşluk
  kalır; istenmeyen bir durumsa veriyi kontrol et.
- Döngüsel veri (A'dan B'ye, B'den A'ya): Sankey'de anlamlı değildir; döngüyü kır ya da **ChordChart** kullan.
- Birkaç yüz bağlantı: resim makarnaya döner; küçük akışları "Diğer" altında topla.
- `nodes` kimlik kullanıyorken `source` / `target`'a ad vermek: aynı yazılar olmalıdır.
