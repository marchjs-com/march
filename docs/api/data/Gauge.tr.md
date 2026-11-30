`Gauge`, ibreli bir kadran çizer: arabanın hız göstergesi, stüdyodaki VU ölçer ya da bir saatin yüzü gibi. Ona bir
sayı (ya da sayıyı tutan bir sinyal) ve bir ölçek (`min` / `max`) verirsin; o da yayı, etiketli çentikleri, ibreyi,
göbeği ve ibrenin altındaki sayısal göstergeyi çizer, değer her değiştiğinde ibreyi yay fiziğiyle hareket ettirir.
Renkli `zones` bantları, `redline` kırmızı bölgesi, `peak` tepe işareti, ek `needles` ibreleri, kendi etrafında dönen
tam daire ölçek ve sabit ibrelerin altında dönen ölçek sayesinde March'ın diğer göstergeleri (AnalogClock, Compass,
Altimeter, AttitudeIndicator) bu kadranın üzerine kuruludur.

## Ne zaman kullanılır

- Anlamlı bir aralığı olan ve bir bakışta okunan tek bir canlı sayı: CPU yükü, indirme hızı, hız, motor devri,
  sıcaklık: **Gauge**.
- Mikrofonun ya da bir ses öğesinin ses yüksekliğini ibreyle göstermek: `variant="vu"` ve `source` ile **Gauge**.
- Ses yüksekliğini LED bölmeleri, tepe ve kırpılma ışıklarıyla göstermek: **LevelMeter**.
- 0'dan bitişe giden bir iş: kadran değil **Progress** (çubuk).
- Pil şarjı: **BatteryGauge**. Yön: **Compass**. Saat: **AnalogClock**.
- İnsanların karşılaştıracağı ya da kopyalayacağı kesin sayılar: ibre yerine **StatTile** ya da tablo daha iyi okunur.

## Nasıl çalışır

`Gauge` bir kez çalışır ve içinde SVG kadran (viewBox'ta 200 birim genişlik) ile HTML göstergesi olan bir
`<div class="m-gauge">` döndürür. Prop'ların neredeyse hepsi düz değer ya da erişimci / sinyal alır; değişince yalnızca
ilgili yol ya da öznitelik yeniden çizilir.

- **Değer.** `value`, `min`…`max` arasına sıkıştırılır (ölçek dönmüyorsa). `null` / `undefined`, `min` demektir.
  `max`, `min`'den büyük değilse ölçek `min`…`min + 1` olur.
- **İbre** değeri hareket motoruyla izler: `needle="spring"` (varsayılan, hafif taşar), `"vu"` (VU ölçerin 300 ms
  balistiği) ya da `"none"` (atlar). Hareketin ortasında gelen yeni değer, ibrenin o anki yerinden devam eder.
  `motion={false}` ya da kullanıcının azaltılmış hareket ayarı ibreyi hemen değere koyar.
- **Görünümler** (`variant`, oluşturulurken okunur): `"speedometer"` (270°, 0–100, varsayılan), `"tachometer"`
  (0–8000, binlik etiketler, "×1000 r/min" yazısı, ölçeğin %81,25'inde kırmızı çizgi), `"half"` (180°) ve `"vu"`
  (voltaja göre doğrusal ölçekte −20…+3 dB, bu yüzden dB işaretleri üstte sıklaşır; 0 dB'de kırmızı çizgi; gösterge ve
  göbek yok).
- **Çentikler** varsayılan olarak yuvarlak bir adımla (bir on kuvvetinin 1, 2, 2,5 ya da 5 katı, bkz. `dialStep`) ve
  ana çentikler arasında 4 ara çentikle çizilir. Kırmızı çizgideki ve sonrasındaki çentikler ve etiketler kırmızıdır;
  değer çizgiyi geçince köke `is-redline` eklenir ve kadran parlar.
- **Ses.** `source` verilince ibre kaynağın ses yüksekliğini gösterir; `march/audio` yalnızca o zaman yüklenir (düz
  sayılı bir kadran onu hiç indirmez) ve yalnızca kadran ekrandayken örnekleme yapar. Kaynak kaldırılınca `value`'ya
  dönülür.
- **Tam daire.** `sweep={360}` ile `start` (`min`'in yeri, saat 12'den saat yönünde derece) `wrap`'i açar: değerler
  sıkıştırılmaz, döner; 0–1000 kadranda 1250 bir tur artı 250'dir. `turn` bütün ölçeği (iz, bantlar, çentikler,
  etiketler, tepe işareti) sabit ibrelerin altında döndürür.
- **Temizlik.** Yaylar, tepe zamanlayıcısı ve ses aboneliği kadranın sahibine bağlıdır; kadran kaldırılınca durur.

## Prop'lar

- `value` — gösterilen sayı (canlı). `source` verilmişken yok sayılır.
- `source` — ses kaynağı (`"mic"`, `"demo"`, medya öğesi, akış ya da 0–1 erişimcisi). `vu`'da düzey dB olarak
  gösterilir; 0,5 düzeyi 0 dB'dir.
- `min` / `max` — ölçek. Varsayılan 0 / 100 (tachometer 0 / 8000, vu −20 / +3).
- `variant` — `"speedometer"` (varsayılan), `"tachometer"`, `"half"`, `"vu"`. Reaktif değildir.
- `zones` — tema renk belirteçleriyle (`"success"`, `"warning"`, `"brand-blue"`…) renkli bantlar `[{ from, to, color }]`;
  ölçeğe sıkıştırılır.
- `redline` — kırmızı bölgenin başladığı yer (oradan `max`'a kırmızı bant eklenir); yoksa `false`.
- `peak` — `true` görülen en yüksek değerde işaret tutar; bir sayı işareti o değere koyar. Varsayılan kapalı.
- `peakHold` — tutulan tepenin şimdiki değere düşmeden önce kaldığı ms; `0` (varsayılan) tutar.
- `ticks` — `{ step, values, minor, labels }` ya da `false`. `values` ana çentikleri tek tek verir; `labels` `false`
  ya da `(v) => metin` işlevidir.
- `needle` — `"spring"` (varsayılan; vu görünümünde `"vu"`), `"vu"`, `"none"`.
- `needles` — ek ibreler: `[{ value, label, color, length, width, tip, tail, move, silent, class }]`. Yeniden kurulan
  dizi aynı ibre düğümlerini ve hareketlerini korur. `value` yoksa yalnız bunlar çizilir.
- `readout` — `true` (yuvarlanan CountRoll sayısı), `"odometer"` (sayı çarkları), bir düğüm ya da
  `(value) => düğüm`; `false` gizler. Varsayılan true (vu: false).
- `unit` — göstergenin altında ve okunan değerde birim (`"km/h"`, `"%"`).
- `format` — gösterge ve okunan değer için `(v) => metin` ya da `Intl.NumberFormat` seçenekleri. Varsayılan: sayfanın
  dilinde tam sayı.
- `caption` — kadrana basılı metin; `false` ile yok.
- `size` — px cinsinden genişlik. Varsayılan 220 (half 240, vu 260).
- `sweep` — ölçeğin açısı, 90–360°. `start` — `min`'in yeri. `wrap` — dairesel ölçek (360°'de varsayılan açık).
- `turn` — ölçeğin saat yönünde döndüğü derece (pusula gülü: `turn={-heading}`).
- `inlay` — kadran yüzüne, ölçeğin ve ibrelerin altına çizilen kendi düğümün ya da işlevin.
- `parts` — parçaları kapat: `face`, `track`, `arc`, `zones`, `ticks`, `labels`, `caption`, `needle`, `needles`,
  `hub`, `peak`, `readout`, `glass`, `inlay`. Canlıdır: bir getter (ya da sinyal) parçaları sonradan açıp kapatabilir;
  bir parça yalnız kendi anahtarı değişince yeniden çizilir.
- `color` — ibrenin ve değer yayının tema renk belirteci. Varsayılan: vurgu rengi.
- `motion` — `false` / `"none"`: animasyon yok.
- `label` — erişilebilir ad. Varsayılan "Gauge".
- `class` — köke eklenen sınıf.

## Olaylar

- `onPeak(value)` — `peak` `true` iken yeni bir en yüksek değer (ilk değerde çağrılmaz).
- `onRedline(on, value)` — değer kırmızı bölgeye girdi (`true`) ya da çıktı (`false`).

## Örnek

```tsx
import { Gauge } from "march/data";

function ServerLoad(props: { cpu: () => number; avg: () => number }) {
  let $alarm = false;
  return <div class="panel">
    {/* a half dial: green / amber bands, red from 85 %, a needle for the 5-minute average */}
    <Gauge
      variant="half"
      value={props.cpu}
      unit="%"
      label="CPU load"
      zones={[{ from: 0, to: 60, color: "success" }, { from: 60, to: 85, color: "warning" }]}
      redline={85}
      peak
      peakHold={5000}
      needles={[{ value: props.avg, label: "Average", color: "info", length: 0.7 }]}
      onRedline={(on) => { $alarm = on; }}
    />
    <p class:alert={$alarm}>{$alarm ? "Load is in the red zone" : "Load is normal"}</p>
  </div>;
}
```

## Erişilebilirlik ve klavye

Kök, `aria-valuemin`, `aria-valuemax`, `aria-valuenow` ve `aria-valuetext` ("72 %, Average 55 %") taşıyan bir
`role="meter"`'dır ve adını `label`'dan alır. Okunan değer saniyede en fazla dört kez değişir; canlı bir ibre ekran
okuyucuyu boğmaz. SVG'nin kendisi yardımcı teknolojilerden gizlidir. Kadran odak almaz, klavye etkileşimi yoktur;
yalnızca gösterir. Kırmızı bölge yalnızca renkle değil, değerle ve kırmızı çentiklerle de anlatılır.

## Sık yapılan hatalar

- `value={$speed.peek()}` ya da bir kez kopyalanmış düz sayı vermek: ibre hiç kıpırdamaz. Sinyali ya da bir işlevi ver.
- `variant`'ın sonradan değişmesini beklemek: kadran oluşturulurken okunur (`parts` canlıdır).
- `value` ve `source`'u birlikte verip `value`'nun neden yok sayıldığını sormak: kaynak verildiği sürece o kazanır.
- `unit` ve `label`'ı unutmak: ekran okuyucu anlamsız bir "Gauge: 72" duyar.
- Gauge üzerine elle saat ya da pusula çizmek: `sweep`, `wrap`, `needles` ve `turn`'ü zaten ayarlayan AnalogClock ya
  da Compass'ı kullan.
