`RadialBarChart`, satır başına bir halka çizer ve her halka, silik tam uzunluklu bir izin üstünde değeri kadar bir yay
boyunca dolar: daireye bükülmüş iç içe ilerleme çubukları. Birkaç değeri (ulaşılan hedefler, bütçe kategorileri,
etkinlik halkaları) derli toplu ve dikkat çekici biçimde karşılaştırır, bir bakışta okunur: yay ne kadar uzunsa değer o
kadar büyüktür. Varsayılan olarak halkalar dairenin dörtte üçünü kullanır, boş kalan çeyrek halka etiketlerini taşır.

## Ne zaman kullanılır

- Her biri kendi ya da ortak bir üst sınıra göre birkaç değer (yaklaşık 3 ile 8), derli toplu yuvarlak biçimde:
  **RadialBarChart**.
- Tek puan: **ProgressRing**. Tek bütünün parçaları: **PieChart**.
- Çok sayıda değerin kesin karşılaştırması: çubuk grafik; çünkü farklı yarıçaplı yayları uzunlukla karşılaştırmak zordur.
- Bir öğenin birkaç ölçüsünü kollar üzerinde karşılaştırmak: **RadarChart**.

## Nasıl çalışır

`RadialBarChart` bir kez çalışır ve bir öğe döndürür; her prop düz değer ya da sinyal / fonksiyon alır.

- **Veri.** Halka başına bir satır: `x` etiketi okur (varsayılan anahtar `"label"`), `y` değeri (varsayılan `"value"`;
  negatif ya da sayı olmayan değerler 0 sayılır). Etiket halkanın kimliğidir; benzersiz tut. İlk satır en dıştaki
  halkadır; halkalar ortadaki delik ile dış kenar arasındaki alanı eşit paylaşır.
- **Tam tur.** Bir halka, değeri üst sınırına ulaşınca doludur. Varsayılan üst sınır `max`'tır (verilmezse en büyük değer);
  tüm halkalar için aynıdır, yani en uzun yay en büyük değere aittir. `rowMax` satır başına üst sınır okur (anahtar ya da
  getter) ve `max`'a üstündür; her halka kendi yüzdesiyse kullan ("20 görevden 12'si", "500 kaloriden 300'ü"). Üst
  sınırı aşan değer tam halka çizer.
- **Açılar.** `startAngle` (saat 12'den saat yönünde derece, varsayılan 0) ve `endAngle` (varsayılan 270) tam halkanın
  açıklığını belirler: 0'dan 270'e sol üst çeyrek etiketler için boş kalır; `endAngle={360}` tam dairedir; `-135`'ten `135`'e
  altı açık bir gösterge yayıdır.
- **Görünüm.** `innerRadius` delik, yarıçapın oranı olarak (0..0.9, varsayılan 0.3); `gap` halkalar arası boşluk, bir
  halka bandının oranı olarak (0..0.9, varsayılan 0.28); `rounded` yuvarlak çubuk uçları (varsayılan `true`); `track` her
  çubuğun arkasındaki silik tam halka (varsayılan `true`).
- **Etiketler.** `labels` her halkanın adını başlangıcına yazar (varsayılan `true`); yazı için fazla ince bir halka (7 px
  altı) etiketsiz kalır.
- **Orta.** Varsayılan olarak ortada üstüne gelinen halkanın değeri ve etiketi, hiçbiri etkin değilse ilk halkanınki
  görünür. `center` bunu değiştirir: bir yazı, `(point) => text` fonksiyonu ya da hiçbir şey için `false`. Delik 18 px'ten
  küçükse orta çizilmez.
- **Gösterge.** Varsayılan kapalı; `legend` halka başına bir düğme gösterir, birini gizlemek alanı diğerleri arasında
  yeniden dağıtır.
- **Hareket.** Halkalar değerlerine sırayla (kademeli) dolar, veri değişince biçim değiştirir ve ayrılırken geri sarılır
  (`animate`).

## Prop'lar

- `data`, `x`, `y`, `max`, `rowMax` — veri ve ölçek.
- `startAngle`, `endAngle`, `innerRadius`, `gap`, `rounded`, `track`, `labels`, `center` — görünüm.
- `format` — orta, araç ipucu ve tablo için değer biçimi (varsayılan `"number"`).
- `xLabel` / `yLabel` — gizli tablonun başlıkları (varsayılan "Label" ve "Value"); değer sütunu `değer / max` gösterir.
- `tooltip` — `true` (varsayılan: yüzde ve "değer / max"), `false` ya da `(point) => content`.
- `legend`, `colors` (veri sırasıyla halka başına bir renk), `animate`, `title`, `description`, `empty`, `class`, `width`,
  `height`, `export` — ortak grafik prop'ları.

## Olaylar

- `onSelect(point)` — halkaya tıklanınca ya da odaktaki halkada Enter / Space'e basılınca. `point`
  `{ index, datum, label, value, max, share }` biçimindedir; `share = value / max`, 0 ile 1 arasındadır.

## Örnek

```tsx
import { RadialBarChart } from "march/charts";

function Goals() {
  let $steps = 6200;
  const rows = () => [
    { goal: "Steps", done: $steps, target: 10000 },
    { goal: "Minutes active", done: 38, target: 60 },
    { goal: "Water (glasses)", done: 5, target: 8 },
  ];
  return (
    <div>
      <button on:click={() => ($steps = Math.min(10000, $steps + 1000))}>Walk a bit</button>
      <RadialBarChart
        data={rows} x="goal" y="done" rowMax="target" height={300}
        format={(v: number) => v.toLocaleString()}
        onSelect={(p) => console.log(p.label, Math.round(p.share * 100) + "%")}
        title="Daily goals"
      />
    </div>
  );
}
```

## Erişilebilirlik ve klavye

SVG `role="img"` taşır, `title` / `description` alır ve odaklanabilir. Ok tuşları, Home / End ve PageUp / PageDown
halkalar arasında gezer (araç ipucu ve orta takip eder), Enter ya da Space seçer, Escape araç ipucunu gizler. Gizli bir
tablo her halkanın etiketini ve `değer / max`'ını listeler. Orta yazı `aria-hidden`'dır; aynı bilgi tabloda vardır.

## Sık yapılan hatalar

- Farklı yarıçaplı halkalarda yay uzunluğunun karşılaştırılabilir olmasını beklemek: aynı pay için iç halkalar piksel
  olarak daha kısadır; açıyı karşılaştır.
- `max` vermeden yüzde vermek: halkalar 100'e değil en büyük değere ölçeklenir. `max={100}` ver.
- On ya da daha fazla değer için kullanmak: halkalar incelir ve etiketler kaybolur; çubuk grafik kullan.
