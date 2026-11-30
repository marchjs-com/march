`timeTicks(duration, options?)`, bir zaman cetvelinin çentiklerini hesaplar: 0'dan `duration` ms'ye, her `step` ms'de
bir küçük çentik ve her `major` ms'de bir etiketli (ana) çentik olan `{ at, major }` girdilerinden bir liste. Aralıkları
vermezsen süreye uygun yuvarlak değerleri kendisi seçer (1, 2, 5, 10, 20, 50, 100, 250, 500 ms, 1 sn, 2 sn, 5 sn,
10 sn, 15 sn, 30 sn, 1, 2, 5, 10 dk); böylece en fazla yaklaşık 8 etiket ve yaklaşık 40 çentik olur. `TimeRuler`
çentiklerini bununla çizer; sen de kendi cetvelini, bir canvas zaman çizelgesini ya da satırların altındaki ızgara
çizgilerini çizerken çağırırsın.

## Ne zaman kullanılır

- Bir `TimeRuler` ile birebir örtüşmesi gereken ızgara çizgileri ya da etiketler.
- Bileşenin uymadığı, canvas'ta ya da SVG'de çizilen bir cetvel.
- Bir TimeRuler'ın belli bir süre için ne göstereceğini test etmek.
- Tarihli grafik eksenleri için `march/charts`'taki `timeTicks`'i kullan (takvim zamanı için ayrı bir fonksiyondur).

## Parametreler

- `duration` — cetvel boyunca süre, ms. Negatif değerler 0 sayılır.
- `options` (isteğe bağlı):
  - `step` — ms cinsinden küçük çentik aralığı. Varsayılan: en fazla yaklaşık 40 çentik veren en küçük yuvarlak aralık;
    hiçbir zaman `major`'dan büyük değil.
  - `major` — ms cinsinden etiketli çentik aralığı. Varsayılan: en fazla 8 etiket veren, `step`'ten küçük olmayan ve
    `step`'in katı olan ilk yuvarlak aralık.
  - `minor` — `false` yalnızca etiketli çentikleri döndürür (`step`, `major` olur).

## Dönüş değeri

`{ at: number, major: boolean }` dizisi; 0'dan başlar, her `step` ms'de bir, `duration` dahil (yarım milisaniye
toleransla) devam eder. `at`, ana aralığın katıysa `major` doğrudur. Seçenekler ne olursa olsun liste 2000 girdide
durur. Etiketler yoktur: TimeRuler onları kendi `format`'ıyla ekler.

## Örnek

```tsx
import { timeTicks, timePercent } from "march/data";

timeTicks(2000);
// [{ at: 0, major: true }, { at: 50, major: false }, … { at: 250, major: true }, … { at: 2000, major: true }]
// 41 ticks: a minor tick every 50 ms, a label every 250 ms

timeTicks(10_000, { minor: false });
// [{ at: 0, major: true }, { at: 2000, major: true }, … { at: 10000, major: true }]

// grid lines under the rows of a timeline, at the ruler's labelled ticks
function Grid(props: { duration: number }) {
  return <div class="grid">
    {timeTicks(props.duration).filter((t) => t.major).map((t) =>
      <span class="grid-line" style={`inset-inline-start: ${timePercent(t.at, props.duration)}`} />)}
  </div>;
}
```

## Sık yapılan hatalar

- Sonuçta etiket beklemek: yalnızca konumları döndürür; `at`'i kendin biçimle (ya da TimeRuler'ın `format`'ına bırak).
- `step`'in katı olmayan bir `major` vermek: bir çentik yalnızca `major`'ın katına düşen bir küçük çentikte ana olur,
  etiketler eksilir (`step: 100, major: 250` için yalnızca 0, 500, 1000… ana olur).
- Saniye vermek: `timeTicks(2)`, her milisaniyede çentiği olan 2 ms'lik bir cetveldir.
