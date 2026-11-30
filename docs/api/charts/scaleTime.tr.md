`scaleTime`, tarihler için `scaleLinear`'dır. Bir başlangıç, bir bitiş tarihi ve piksel aralığı verirsiniz; size tarihi x
konumuna çeviren bir fonksiyon, konumdan tarihe geri çeviren bir fonksiyon ve rastgele milisaniyeler yerine gerçek takvim
sınırlarına (gece yarısı, ayın birinci günü, yılbaşı) denk gelen çentikler verir.

## Ne zaman kullanılır

- Zaman serisinin, zaman çizelgesinin, Gantt grafiğinin x ekseni.
- Düz sayılar: **scaleLinear**. Yalnız çentik değerleri: **timeTicks**.

## Nasıl çalışır

Tanım aralığı iki `Date` ya da epoch milisaniyedir (başka her şey `Number()`'dan geçer). İçeride milisaniye üzerinde doğrusal
bir ölçektir; eşleme zamanda doğrusaldır. Üyeler:

- `s(v)` — bir `Date` ya da ms değerinin pikseli.
- `s.invert(px)` — bir pikseldeki `Date`.
- `s.domain` — `[startMs, endMs]`, `s.range`.
- `s.ticks(n = 6)` — "güzel" takvim sınırlarındaki epoch ms değerleri, yaklaşık `n` tane. Birim aralığa göre değişir:
  saniye, dakika, saat, gün, hafta (pazartesiler), ay, çeyrek, yıl.

Çentik sınırları izleyicinin yerel saat diliminde hesaplanır; "gece yarısı" yerel gece yarısıdır. Sınırlama yoktur: tanım
aralığı dışındaki tarihler aralığın dışına eşlenir.

## Parametreler

- `domain` — `Date` ya da ms olarak `[başlangıç, bitiş]`.
- `range` — piksel cinsinden `[başlangıç, bitiş]` (varsayılan `[0, 1]`).

## Dönüş değeri

Bir `TimeScale`.

## Örnek

```tsx
import { scaleTime, scaleLinear } from "march/charts";

const start = new Date(2026, 0, 1), end = new Date(2026, 11, 31);
const x = scaleTime([start, end], [40, 560]);
const y = scaleLinear([0, 100], [180, 20]);

const fmt = new Intl.DateTimeFormat("en", { month: "short" });
export const Axis = () => (
  <svg viewBox="0 0 600 200">
    {x.ticks(6).map((t) => <text x={x(t)} y="196" text-anchor="middle">{fmt.format(t)}</text>)}
    <circle cx={x(new Date(2026, 5, 15))} cy={y(72)} r="4" />
  </svg>
);
```

## Sık yapılan hatalar

- Tarih metinlerini elle çözmek: `Date` nesneleri (ya da ms) verin; "2026-06-15" gibi bir metin sayı değildir ve `NaN` verir.
- UTC çentik beklemek: yerel saat dilimini izlerler.
- Saniye ile milisaniyeyi karıştırmak.
