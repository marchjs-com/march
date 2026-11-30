`Thermometer` cam bir termometre çizer: bir yay hareketiyle yükselip alçalan sıvı sütunu, tüpün yanında °C ya da °F
ölçek (ya da her iki yanda birer tane), sıvıyı da renklendiren renkli bölgeler ve haznenin altında dönen bir gösterge.
Hava durumu kartları, akıllı ev odaları, sunucu ya da motor sıcaklıkları ve ateş çizelgesi için uygundur. Değerler her
zaman °C verilir; `unit="F"` yalnızca gösterilen şeyi değiştirir (ölçek, gösterge, okunan değer), Fahrenheit çentikleri
de yuvarlak sayılardır.

## Ne zaman kullanılır

- Fiziksel bir okuma gibi gösterilen sıcaklık: **Thermometer**.
- Zaman içindeki sıcaklık: bir **LineChart**.
- Yuvarlak kadranda değer (hız, basınç): **Gauge**.
- Hızlı değişen düzey (ses, yük): **LevelMeter**.
- Cümle ya da kart içinde yalnızca sayı: biçimle ve **StatTile** kullan.

## Nasıl çalışır

`Thermometer` bir kez çalışır ve `role="meter"` olan bir kökün içinde bir SVG (`viewBox 0 0 100 240`, ekran
okuyuculardan gizli) ile bir gösterge çizer.

- `value` canlı okunur. `min`…`max`'ın 5 derece ötesine kadar sınırlanır; aralık dışı bir okuma kaybolmaz, sütun ucun
  biraz ötesinde görünür. `null` / `undefined` sütunu `min`'e koyar.
- Sütun değeri hareket motorunun bir yayıyla izler; yeni değer yayı yolun ortasında yeniden hedefler.
  `motion={false}` / `"none"` ya da azaltılmış harekette sütun hemen değerin üstünde durur.
- Ölçek, gösterdiği birimde hesaplanır: °F ölçekte çentikler yuvarlak Fahrenheit sayılarıdır (0, 20, 40…) ve °C
  karşılıklarının yerine konur. Ana çentikler etiket alır; küçük çentik ikisinin ortasındadır. `step` ana ölçeğin ana
  adımını belirler; verilmezse yaklaşık 8 çentik için yuvarlak bir adım seçilir.
- `zones` tüpün yanında ince renkli bantlar olarak çizilir. `color` verilmemişse sıvı, değerin içinde bulunduğu
  bölgenin rengini, hiçbirinde değilse `danger` kırmızısını alır.
- Gösterge, basamaklarını yeni değere döndüren bir `CountRoll`'dur (hareketsiz kipte dönmez).
- Okunan değer saniyede dört güncellemeyle sınırlanır; canlı bir sensör ekran okuyucuyu boğmaz.

## Prop'lar

- `value` — °C cinsinden sıcaklık. Zorunlu. Sayı, sinyal ya da erişimci.
- `unit` — `"C"` (varsayılan) ya da `"F"`: ölçeğin, göstergenin ve okunan değerin birimi.
- `secondary` — `true` sağ tarafa öbür birimde ikinci bir ölçek ekler. Varsayılan `false`.
- `min` / `max` — °C cinsinden ölçek aralığı. Varsayılan −30 ve 50. `min`'den büyük olmayan `max`, `min + 1` olur.
- `zones` — °C cinsinden renkli bantlar: `[{ from, to, color }]`, `color` bir tema renk belirteci. Ölçeğe sığdırılır.
- `color` — bölge rengi yerine sıvının tema renk belirteci.
- `step` — gösterilen birimde ana çentik adımı. Varsayılan: yaklaşık 8 yuvarlak çentik.
- `format` — gösterge ve okunan değer için `Intl.NumberFormat` seçenekleri. Varsayılan: en fazla bir ondalık.
- `label` — erişilebilir ad. Varsayılan "Temperature" (çevrilir).
- `size` — px cinsinden yükseklik. Varsayılan 220.
- `parts` — parçaları kapat: `tube`, `ticks`, `labels`, `zones`, `secondary`, `readout`, `glass` (parlama çizgisi). Bir
  kez okunur.
- `motion` — `false` ya da `"none"`: yay yok, sütun atlar.
- `class` — köke (`m-thermo`) eklenen sınıflar.

Kendi değerlerini çevirmek için `toFahrenheit(c)` ve `toCelsius(f)` yardımcıları da dışa aktarılır.

## Örnek

```tsx
import { Thermometer, toCelsius } from "march/data";

function RoomCard(props: { name: string; reading: number }) {
  return <article class="room">
    <h3>{props.name}</h3>
    <Thermometer
      value={props.reading}
      min={-10} max={40}
      // the liquid turns blue when freezing and red when hot
      zones={[
        { from: -10, to: 0, color: "info" },
        { from: 18, to: 24, color: "success" },
        { from: 28, to: 40, color: "danger" },
      ]}
      label={`${props.name} sıcaklığı`}
      size={180}
    />
  </article>;
}

// a sensor that reports Fahrenheit: convert to °C, show °F with a °C scale on the other side
function Greenhouse(props: { fahrenheit: number }) {
  return <Thermometer value={toCelsius(props.fahrenheit)} unit="F" secondary format={{ maximumFractionDigits: 0 }} />;
}
```

## Erişilebilirlik ve klavye

Kök, `label` ile adlandırılmış bir `role="meter"`'dır; gösterilen birimde `aria-valuemin`, `aria-valuemax`,
`aria-valuenow` ve `aria-valuetext` ("23,5 °C") taşır. Çizim ve dönen basamaklar yardımcı teknolojiden gizlenir; ölçer
aynı şeyi söyler. Odaklanmaz ve klavye etkileşimi yoktur. Bölgeler yalnızca renktir: bir bölgenin anlamı varsa ("çok
sıcak"), bunu termometrenin yanında metinle de söyle.

## Sık yapılan hatalar

- `unit="F"` ile `value`'ya Fahrenheit vermek: `value` her zaman °C'dir. Önce `toCelsius` ile çevir.
- °F gösterim için `min` / `max`'ı Fahrenheit vermek: aralık da °C'dir.
- `step`'in ikinci ölçeğe de uygulanmasını beklemek: yalnızca ana ölçeği belirler; öbür birim kendi adımını seçer.
- `color`'a ya da bir bölgenin `color`'ına CSS rengi vermek: tema renk belirteci alırlar (`"info"`, `"brand-orange"`).
- `parts`'ı ilk çizimden sonra değiştirmek: bir kez okunur.
