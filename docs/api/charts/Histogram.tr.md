`Histogram` değerlerin nasıl dağıldığını gösterir: kaç teslimat 10–15 dakika sürdü, kaçı 15–20, vb. Ona ham değerleri
(bir sayı listesi ya da satırlar ve okunacak alan) verirsin; aralığı yuvarlak sayılarda eşit kutulara böler, her
kutudaki değerleri sayar ve birbirine değen çubuklar çizer. Birikimli toplamları (`cumulative`), normalleştirilmiş
yükseklikleri (`density`), çubukların üstünde düzgün bir eğriyi (uydurulmuş normal eğri ya da çekirdek yoğunluk
tahmini) ve aynı kutular üzerinde yarı saydam renklerle üst üste binen birkaç grubu gösterebilir.

## Ne zaman kullanılır

- Bir dağılımın biçimi (yanıt süreleri, yaşlar, puanlar, fiyatlar): **Histogram**.
- Birkaç dağılımın özetlerini yan yana karşılaştırmak (ortanca, çeyrekler, aykırılar): **BoxPlot**.
- Zaten saydığın kategori başına miktarlar: **BarChart**.
- İki sayısal değişkeni birbirine karşı göstermek: **ScatterChart**.
- Grafik olmadan kendi çizimin ya da tablon için kutular: `binsOf` ve `countBins`.

## Nasıl çalışır

`Histogram` bir kez çalışır ve türetilmiş değerlerden bir SVG kurar; `data` (sinyal ya da fonksiyon) ya da bir
kutulama prop'u değişince her şey yeniden hesaplanır ve çubuklar dönüşür.

- **Değerler:** her satır `value` ile okunur (varsayılan: sayı ya da metinse satırın kendisi, değilse `value` alanı)
  ve sayıya çevrilir; sayı olmayanlar atlanır. `group` ile satırlar o alana göre ayrılır.
- **Kutular:** tüm grupların değerlerinden birlikte `binsOf` ile hesaplanır; göstergeden bir grubu gizlemek kutuları
  kaydırmaz. `bins` yoksa sayı Sturges kuralını (`log2(n) + 1`) izler; `bins` yaklaşık o kadarını ister ve düzgün
  eşiklere yuvarlar; `binWidth` kesin genişliği belirler ve kazanır; `domain` kutulanan aralığı sabitler (dışındaki
  değerler sayılmaz).
- **Yükseklikler:** bir kutu `[x0, x1)` aralığındaki değerleri sayar, son kutu üst kenarını da içerir. `cumulative`
  her çubuğu üst kenarına kadarki toplam yapar. `density` `n × genişlik`'e böler, çubuk alanlarının toplamı 1 olur;
  `cumulative` ile 0'dan 1'e paylar verir.
- **Eğri:** `curve="normal"` her görünen grubun ortalamasına ve standart sapmasına uydurulmuş bir çan eğrisi çizer;
  `"kde"` (ya da `true`) `bandwidth` verilmedikçe Silverman genişliğiyle bir çekirdek yoğunluk tahmini çizer. İkisi de
  çubuklara göre ölçeklenir (sayı, yoğunluk ya da birikimli toplam) ve grup başına en az iki değer ister.
- **Eksenler:** sığdıkça çentikleri kutu kenarları olan doğrusal bir x ekseni; 0'dan başlayıp düzgün çentiklere
  yuvarlanan bir değer ekseni (`yMax` tepeyi sabitler). Varsayılan boyut: kap genişliği × 260.
- **Hareket:** çubuklar grup ve kutu numarasına göre anahtarlanır; yeniden kutulama her çubuğun x'ini, genişliğini ve
  yüksekliğini dönüştürür; fazla kutular tabandan büyür, kalkanlar tabana çöker. Eğri yükselir ve dönüşür.
  Azaltılmış harekette atlar.

## Prop'lar

- `data` — ham sayılar ya da satırlar; dizi, sinyal ya da dizi döndüren fonksiyon.
- `value` — bir satırın değeri: anahtar ya da getter. `group` — satırları üst üste binen gruplara ayıran anahtar ya
  da getter; `groupLabels` — gösterge, ipucu ve tablo için `{ grupDeğeri: etiket }` adları.
- `bins` — yaklaşık kaç kutu (düzgün eşiklere yuvarlanır). `binWidth` — kesin genişlik, `bins`'e üstün gelir.
  `domain` — kutulanacak `[min, max]`.
- `cumulative`, `density` — yukarıya bak. İkisi de varsayılan `false`.
- `curve` — `"normal"`, `"kde"` (ya da `true`) ya da `false` (varsayılan). `bandwidth` — x biriminde çekirdek
  genişliği.
- `marks` — referans işaretleri; `{ x: "average" }`, `"median"`, `"min"`, `"max"` bir grubun istatistiğini çizer
  (`series` yoksa ilk görünen grup); `{ x: 30, label: "Hedef" }` sabit bir çizgi.
- `xFormat` — kutu kenarlarının biçimi. `format` — yüksekliklerin biçimi. İkisi de varsayılan `"number"`.
- `yMax`, `grid` (varsayılan `true`), `gap` (çubuklar arası px, varsayılan 1).
- `xTitle`, `yTitle` — eksen başlıkları. `xLabel` / `yLabel` — aralığın ve değerin tablo ve ipucu adları (varsayılan
  "Range" ile "Count", "Density" ya da "Share").
- `tooltip` — `true` (varsayılan), `false` ya da `(point) => içerik`.
- `animate` — `true` (varsayılan yay), `false`, bir easing adı, bir seçenek nesnesi ya da çubuk başına fonksiyon.
- `legend` (iki ya da daha çok grupta gösterilir), `title`, `description`, `empty`, `colors`, `width`, `height`,
  `export`, `class` — her grafikteki gibi.

## Olaylar

`onSelect(point)` — bir kutuya tıklama ya da klavyedekinde Enter / Boşluk. `point`, `{ index, x0, x1, label, count,
value, counts, values, group }`'tur: `count` kutudaki değer sayısı, `value` çizilen yükseklik, `counts` / `values` grup
başına.

## Örnek

```tsx
import { Histogram } from "march/charts";

type Delivery = { minutes: number; city: string };

function DeliveryTimes(props: { rows: Delivery[] }) {
  let $byCity = false;
  return <section>
    <label><input type="checkbox" bind:checked={$byCity} /> Şehirleri karşılaştır</label>
    <Histogram
      data={props.rows}
      value="minutes"
      group={$byCity ? "city" : undefined}
      binWidth={5}
      curve="kde"
      marks={[{ x: "median", label: "Ortanca" }, { x: 30, label: "Söz verilen", color: "danger" }]}
      xFormat={(v) => `${v} dk`}
      xTitle="Teslimat süresi"
      title="Teslimat süreleri"
    />
  </section>;
}

// plain numbers: the row itself is the value
<Histogram data={[12, 15, 15, 18, 21, 22, 22, 22, 30, 41]} bins={6} cumulative density />
```

## Erişilebilirlik ve klavye

SVG bir `<title>` ve `<desc>` taşır; görünmez bir tablo her kutuyu aralığı ve grup başına değeriyle listeler. Tab
çizime ulaşır; ← → kutular arasında gezer, Home / End uçlara atlar, Enter ya da Boşluk seçer, Escape vurguyu kaldırır.
Etkin kutunun arkasındaki bant ve ipucu klavyeyi izler. Gösterge ögeleri `aria-pressed` taşıyan aç/kapa düğmeleridir.

## Sık yapılan hatalar

- Önceden sayılmış veri vermek (`[{ bin: "0-5", count: 12 }]`): Histogram ham değerleri kutular. Elindeki sayımlar
  için BarChart kullan.
- `bins={7}` ile tam 7 çubuk beklemek: sayı düzgün eşiklere yuvarlanır; kesin denetim için `binWidth` kullan.
- `domain={[0, 97]}` ile son kutunun 97'de bitmesini beklemek: kutu kenarları kutu genişliğine dışa doğru yuvarlanır,
  son kutu 100'e uzanabilir. 97'nin üstündeki değerler yine de çizelgeye girmez (`domain` dışındadır); son kutu yalnız
  kısmen dolar.
- Tek değerli bir grubun üstünde eğri beklemek: normal ve KDE eğrileri en az iki değer ister; o grup yalnızca çubuk
  çizer.
- Yoğunluk yüksekliklerini sayı gibi okumak: `density` ile pay yükseklik değil, alandır (yükseklik × genişlik).
