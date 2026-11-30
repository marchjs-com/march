`scaleLinear`, sayıları bir veri aralığından bir çizim aralığına eşler. Veri dolar ya da derece cinsindedir, ekran piksel
cinsinden; ölçek birini ötekine çeviren fonksiyondur: `x(50)`, 50 değerinin pikselini verir. Ters yönde de çalışır (`invert`)
ve çentik ile yuvarlanmış bir tanım aralığı üretebilir.

## Ne zaman kullanılır

- Özel grafiğin işaretlerini konumlamak: çubuklar, noktalar, ızgara çizgileri, eksenler.
- İmleç konumunu değere geri çevirmek (üzerine gelme): `invert`.
- Tarihler: **scaleTime**. Kategoriler: **scaleBand**. Renkler: **colorScale**.

## Nasıl çalışır

`scaleLinear(domain, range)`, ek üyeleri olan bir fonksiyon döndürür. Eşleme, `domain[0] → range[0]` ve
`domain[1] → range[1]`'den geçen düz bir çizgidir ve iki uçtan öteye uzar (sınırlama yok). Tanım aralığı değerleri sayı ya da
`Number()`'ın okuyabildiği her şey olabilir.

- `s(v)` — `v`'nin pikseli. Sayı olmayan değerler `NaN` verir.
- `s.invert(px)` — bir pikseldeki değer.
- `s.domain`, `s.range` — saklanan çiftler.
- `s.ticks(n = 5)` — tanım aralığı içinde kalan "güzel" değerler (bkz. `niceTicks`).
- `s.nice(n = 5)` — tanım aralığı çentiklere yuvarlanmış yeni bir ölçek.

Ters bir aralık ekseni çevirir: `[height, 0]`, büyük değerleri ekranda yukarı çıkarır; SVG'nin y'si aşağı baktığı için
grafiklerin istediği budur. Tanım aralığının genişliği 0 ise her değer aralığın ortasına eşlenir. Ölçek değişmezdir ve durum
tutmaz; veri ya da boyut değişince yenisini oluşturun.

## Parametreler

- `domain` — verinin `[min, max]`'ı (varsayılan `[0, 1]`).
- `range` — piksel cinsinden `[başlangıç, bitiş]` (varsayılan `[0, 1]`).

## Dönüş değeri

Bir `LinearScale`.

## Örnek

```tsx
import { scaleLinear } from "march/charts";

const data = [12, 48, 31, 90, 64];
const w = 300, h = 120;
const y = scaleLinear([0, Math.max(...data)], [h, 0]).nice(); // rounded to 0..100, flipped
const x = (i: number) => 20 + i * 55;

export const Bars = () => (
  <svg viewBox={`0 0 ${w} ${h}`}>
    {y.ticks(4).map((t) => <line x1="0" x2={w} y1={y(t)} y2={y(t)} stroke="var(--m-border)" />)}
    {data.map((v, i) => <rect x={x(i)} width="40" y={y(v)} height={h - y(v)} fill="var(--m-accent)" />)}
  </svg>
);
```

## Sık yapılan hatalar

- y ekseni için aralığı çevirmeyi unutmak.
- Sınırlama beklemek: aralık dışı değerler aralığın dışına eşlenir.
- `nice()` sonucuna tekrar `.nice()` uygulayıp özgününü beklemek: her çağrı yeni bir ölçektir.
