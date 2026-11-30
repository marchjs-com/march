`unwrap(prev, next, span)` dairesel bir değeri kesintisiz hâle getirir. Yön, saat ibresi ve açı gibi değerler her
`span` birimde bir kendini tekrarlar (360 derece, 60 dakika); böyle bir değer dikiş yerini geçince ham sayı sıçrar
(350° → 10°) ve ona doğru canlandırılan her şey uzun yoldan geri döner. `unwrap`, `next`'e `span` modülünde eşit olan
ve `prev`'e en yakın sayıyı döndürür; böylece canlandırma kısa yoldan gider.

## Ne zaman kullanılır

Dönen bir büyüklüğü ara değerlerle hareket eden bir şeye verirken kullan: `wrap` açık bir Gauge, kendi SVG'nde bir
döndürme, hareket motorundan bir yay. Compass ve AnalogClock yönlerini ve ibrelerini zaten bununla hesaplar; yalnızca
kendi kadranların için gerekir. Bir değeri göstermek için tek tura geri getirmek istiyorsan (derece için) `normHeading`
kullan.

## Parametreler

- `prev` — en son ürettiğin kesintisiz değer. İlk seferde `NaN` (ya da sonlu olmayan herhangi bir sayı) ver: o zaman
  `next` değişmeden döner.
- `next` — yeni ham okuma, herhangi bir turda.
- `span` — bir turun uzunluğu (derece için 360, dakika ölçeği için 60).

## Dönüş değeri

`prev + d`; burada `d`, çember üzerinde `prev`'den `next`'e işaretli en kısa uzaklıktır (`-span / 2` ile `+span / 2`
arası). Sonuç `span`'i aşabilir ya da 0'ın altına inebilir; onu sakla ve bir sonraki çağrıda `prev` olarak geri ver.

## Örnek

```ts
import { unwrap } from "march/data";
import { computed } from "march";

unwrap(350, 10, 360);   // 370: 20° forward, not 340° back
unwrap(10, 350, 360);   // -10
unwrap(NaN, 10, 360);   // 10: the first reading

// a heading that a needle can follow smoothly
let last = NaN;
const continuous = computed(() => (last = unwrap(last, rawHeading(), 360)));
```

## Sık yapılan hatalar

- `prev` olarak bir önceki açılmış sonucu değil, bir önceki ham okumayı vermek: değer yine tek tura oturur ve sıçrama
  geri gelir.
- Açılmış sayıyı insanlara göstermek ("370°"): önce `normHeading` ya da mod ile biçimlendir.
- Dönmeyen değerlerde (hız gibi) kullanmak: büyük ve gerçek bir değişimi küçük bir değişime çevirir.
