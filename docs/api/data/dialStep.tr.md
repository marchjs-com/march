`dialStep(span, count)` bir kadranın ana çentikleri arasındaki adımı seçer. Ölçek boyunca yaklaşık `count` adım veren
"yuvarlak" bir adım (bir on kuvvetinin 1, 2, 2,5 ya da 5 katı) döndürür ve mümkün olduğunda ölçeği tam böler; böylece
son ana çentik ölçeğin sonuna denk gelir. `ticks.step` vermediğinde Gauge bunu kullanır.

## Ne zaman kullanılır

Gauge'un yapı taşlarından biridir; kendi kadranını ya da ölçeğini çizen ve hazır göstergelerle aynı çentikleri isteyen
geliştiriciler için dışa açılmıştır. Uygulama kodunda nadiren çağırırsın: Gauge'a `ticks={{ step }}` ver ya da hiçbir
şey verme. Grafik eksenleri için grafiklerin kendi "güzel sayı" mantığı vardır; o yalnızca yuvarlar, ölçeğin sonunda
bitmeye çalışmaz.

## Parametreler

- `span` — ölçeğin uzunluğu (`max - min`). İşareti yok sayılır; `0`, `1` kabul edilir.
- `count` — kabaca istediğin adım sayısı (Gauge yarım kadranda 6, 270° kadranda 10, tam dairede 12, takometrede 8
  ister).

## Dönüş değeri

Pozitif bir sayı. `span / count` çevresindeki yuvarlak adaylar arasında `span`'i `count × 0.5` ile `count × 1.6`
arasında tam sayıda adıma bölenler öne alınır; adım sayısı `count`'a en yakın olan kazanır. Hiçbiri tam bölmüyorsa
`span / count`'a en yakın aday döner.

## Örnek

```ts
import { dialStep } from "march/data";

dialStep(100, 10);   // 10   → 0, 10, 20 … 100
dialStep(240, 10);   // 20   → 12 steps that end on 240 (24 would not be round)
dialStep(8000, 8);   // 1000 → a tachometer's 0 … 8
dialStep(1000, 12);  // 100

// ticks for your own scale
const step = dialStep(max - min, 8);
const majors = [];
for (let v = min; v <= max; v += step) majors.push(v);
```

## Sık yapılan hatalar

- Tam olarak `count` adım beklemek: `count` bir istektir; adım yuvarlak olsun ve ölçeğin sonunda bitsin diye seçilir.
- `min` adımın katı değilken döngüye `min`'den başlamak: Gauge, `min`'e eşit ya da büyük ilk adım katından başlar.
