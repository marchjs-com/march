`PieChart`, bir bütünün nasıl bölündüğünü gösterir: verinin her satırı, açısı toplamdaki payı olan bir dilim olur.
`donut` ile halkaya çevirirsen ortadaki boşluk toplamı (ya da verdiğin herhangi bir içeriği) gösterir; grafiğin içinde
"toplam ciro" yazmak için kullanışlıdır. Dilimler grafik görününce açılır, veri değişince yeni açılarına yumuşakça döner
ve göstergeden gizlenebilir. Bir dilimin üstüne gelmek ya da odaklanmak onu dışarı çıkarır ve payını, değerini gösterir.

## Ne zaman kullanılır

- Bir bütünü oluşturan ve paylarını kabaca karşılaştırmak istediğin birkaç parça (altıya kadar): **PieChart**.
- Tek bir yüzde: **ProgressRing**; bir metriğin hedefe göre durumu: **BulletChart**.
- Çok kategori ya da kesin karşılaştırma: çubuk grafik daha okunaklıdır; uzunluklar açılardan daha kolay karşılaştırılır.
- Hiyerarşik paylar: pasta değil, treemap ya da sunburst.

## Nasıl çalışır

`PieChart` bir kez çalışır ve bir öğe döndürür; her prop düz değer ya da sinyal / fonksiyon alır.

- **Veri.** `data`'da dilim başına bir satır olur. `x` dilimin etiketini okur (varsayılan anahtar `"label"`), `y`
  değerini (varsayılan `"value"`; alan listesi verirsen yalnızca ilki kullanılır). Negatif ya da sayı olmayan değerler 0
  sayılır. Etiket dilimin kimliğidir: veri değişince dilimler etikete göre eşleşir; etiketleri benzersiz tut.
- **Açılar.** Bir dilimin açısı, değerinin *gösterilen* tüm dilimlerin toplamına oranıdır. Dilimler saat 12'den başlar ve
  veri sırasıyla saat yönünde gider. `padAngle` (radyan; iki ya da daha çok dilim varsa varsayılan 0.01) dilimler arasında
  küçük bir boşluk bırakır.
- **Halka.** `donut={true}` yarıçapın %60'ı kadar bir delik açar; 0 ile 0.95 arası bir sayı oranı belirler. Halkada
  delik `center`'ı, verilmezse gösterilen dilimlerin biçimlenmiş toplamını gösterir.
- **Dilim yazıları.** `labels="percent"` (ya da `true`), `"value"` ya da `"label"` dilimlerin üstüne yazı koyar;
  varsayılan yazı yok. Yaklaşık 18°'den (0.32 rad) ince dilimler, yazı taşmasın diye yazısız kalır.
- **Gösterge.** Satır başına bir düğme (`legend={false}` olmadıkça); tek dilimde, `legend` ile istemedikçe gösterge olmaz. Bir dilimi gizlemek onu kaldırır, diğer dilimler daireyi
  doldurmak için büyür; halkanın ortasındaki toplam ve her pay yeniden hesaplanır.
- **Vurgu.** İmlecin ya da klavye odağının üstündeki dilim `pop` px (varsayılan 6; 0 yerinde tutar) dışarı kayar.
- **Hareket.** Dilimler başlangıç kenarlarından açılır; `stagger` verirsen sırayla; veri değişince yeni açılarına döner
  ve ayrılırken kapanır (`animate`).
- **Boyut.** Genişlik kabı doldurur (ölçülene kadar 320 px); yükseklik varsayılan 240. Daire sığabildiği kadar büyük olur.

## Prop'lar

- `data`, `x`, `y` — veri. `format` — araç ipucu, merkez ve tablo için değer biçimi (varsayılan `"number"`).
- `donut`, `padAngle`, `center`, `labels`, `pop` — görünüm.
- `xLabel` / `yLabel` — gizli tablodaki etiket ve değer sütunlarının başlıkları (varsayılan "Label" ve "Value"; çevrilir).
- `tooltip` — `true` (varsayılan: yüzde ve değer), `false` ya da `(point) => content`.
- `legend`, `colors` (veri sırasıyla dilim başına bir renk), `animate`, `title`, `description`, `empty`, `class`, `width`,
  `height`, `export` — ortak grafik prop'ları.

## Olaylar

- `onSelect(point)` — dilime tıklanınca ya da odaktaki dilimde Enter / Space'e basılınca. `point`
  `{ index, datum, label, x, y, value, share }` biçimindedir: `index` satırın `data`'daki sırası, `share` gösterilen
  toplamın bir kesri (0..1). `x` etiket, `y` değerdir (diğer grafiklerle aynı biçim için tutulur).

## Örnek

```tsx
import { PieChart } from "march/charts";

function Revenue() {
  let $selected = "";
  const sources = [
    { channel: "Direct", amount: 4200 },
    { channel: "Search", amount: 3100 },
    { channel: "Social", amount: 1800 },
    { channel: "Email", amount: 900 },
  ];
  return (
    <div>
      <PieChart
        data={sources} x="channel" y="amount" donut labels="percent" height={260}
        format={["money", "USD", 0]} center="Revenue"
        onSelect={(p) => ($selected = `${p.label}: ${Math.round(p.share * 100)}%`)}
        title="Revenue by channel"
      />
      <p>{$selected}</p>
    </div>
  );
}
```

## Erişilebilirlik ve klavye

SVG `role="img"` taşır, `title` / `description` alır ve odaklanabilir. Ok tuşları, Home / End ve PageUp / PageDown
dilimler arasında gezer (araç ipucu takip eder), Enter ya da Space seçer, Escape araç ipucunu gizler. Gösterge öğeleri
`aria-pressed` taşıyan gerçek düğmelerdir. Gizli bir tablo her satırın etiketini ve değerini listeler. Dilimleri yalnızca
renk ayırdığından `labels`'i aç ya da göstergeyi görünür tut.

## Sık yapılan hatalar

- Tek pastaya düzinelerce satır koymak: küçük dilimler okunmaz olur; kuyruğu "Diğer" altında topla.
- "Çıkar" anlamında negatif değer vermek: 0 sayılır; pasta onları gösteremez.
- Yinelenen etiketler: dilimler etikete göre eşleşir; aynı etiketli iki satır veri değişince çakışır.
- Halka ortasının tüm satırların toplamını göstereceğini beklemek: *gösterilen* dilimlerin toplamını gösterir.
