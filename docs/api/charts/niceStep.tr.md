`niceStep`, bir eksen için düzgün bir aralık seçer. 0'dan 94'e kadar bir değer aralığında yaklaşık beş çentik isterseniz ham
adım 18,8 olur ve kimse bunu okumak istemez; `niceStep` onu 20'ye yuvarlar: on'un kuvvetinin 1, 2 ya da 5 katı olan "güzel" sayı
ailesinden bir adım.

## Ne zaman kullanılır

- Kendi çentiklerinizi, ızgara çizgilerinizi ya da histogram kutularınızı yerleştiriyor ve insana uygun bir adım istiyorsanız:
  `niceStep`.
- Hazır çentik değerleri ve dışa yuvarlanmış bir tanım aralığı istiyorsanız: **niceTicks**. Bir ölçeğin çentikleri:
  `scale.ticks()`.

## Nasıl çalışır

`raw = |span| / count`. Sonuç, `raw`'ın mantisi `f`'ye göre seçilen on'un bir kuvvetinin `1`, `2`, `5` ya da `10` katıdır:
`f >= 7.5` → 10, `f >= 3.5` → 5, `f >= 1.5` → 2, aksi halde 1. Yani adım hissen ham sayıya en yakın güzel sayıdır; ille de
daha küçük ya da büyük değildir ve aralık sayısı tam `count` değil, "yaklaşık"tır. Sonuç, `0.30000000000000004` gibi
kayan nokta gürültüsünden kaçınmak için 12 anlamlı basamağa yuvarlanır. Aralık 0 (ya da sonlu değil) ise `1` döner.

## Parametreler

- `span` — aralığın büyüklüğü (maks - min); işaret yok sayılır.
- `count` — istenen aralık sayısı (varsayılan 5; 1'den küçük değerler 1 sayılır).

## Dönüş değeri

Pozitif bir sayı.

## Örnek

```ts
import { niceStep } from "march/charts";

niceStep(94, 5);   // 20  (raw 18.8)
niceStep(1, 5);    // 0.2
niceStep(7300, 4); // 2000 (raw 1825)
niceStep(0);       // 1

// Grid lines every nice step through a range
const [min, max] = [3, 94];
const step = niceStep(max - min, 6);
const first = Math.ceil(min / step) * step;
const lines: number[] = [];
for (let v = first; v <= max; v += step) lines.push(v);
```

## Sık yapılan hatalar

- Tam `count` kadar aralık beklemek.
- Zaman için kullanmak: günler, saatler ve aylar on'un kuvveti değildir; `timeTicks` / `scaleTime` kullanın.
