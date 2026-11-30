`mix(a, b, t)` iki rengi karıştırır: `t = 0` iken `a`, `t = 1` iken `b`, `0.5` iken tam aradaki rengi alırsın. Kırmızı,
yeşil, mavi ve alfa kanalının her biri sRGB'de bir renkten diğerine düz çizgide ilerler. `colorAt`, gradyanın iki durağı
arasındaki rengi bulmak için bunu kullanır; sen de üzerine gelme tonu, açıklık ölçeği ya da iki renkli ısı haritası için
kullanabilirsin.

## Ne zaman kullanılır

- İki bilinen rengin arasındaki bir rengi sayı olarak istiyorsun.
- Bütün bir gradyanın bir konumundaki renk için: `colorAt`. Durumlar arasında animasyonlu renk geçişi için: hareket
  motoru (OKLab'da karıştırır, daha yumuşak görünür).
- Beyaza doğru açmak ya da siyaha doğru koyulaştırmak için `{ r: 255, g: 255, b: 255, a: 1 }` ya da siyahla karıştır.

## Parametreler

- `a`, `b` — `{ r, g, b, a }` renkleri (kanallar 0–255, alfa 0–1), örneğin `parse`'tan.
- `t` — `b`'nin payı: 0 `a`'yı, 1 `b`'yi verir. Sıkıştırılmaz: `-0.5` ya da `1.5` uçların ötesine taşar ve değerler
  0–255 dışına çıkabilir.

## Dönüş değeri

Yeni bir `{ r, g, b, a }`. Kanallar yuvarlanmaz; `format` metin yazarken yuvarlar.

## Örnek

```ts
import { mix, parse, format } from "march/ui";

const orange = parse("#f2801f")!;
const purple = parse("#a3338c")!;

format(mix(orange, purple, 0.5));            // "#cb5a56"
const white = { r: 255, g: 255, b: 255, a: 1 };
format(mix(orange, white, 0.8));             // a light tint of the orange
```

## Sık yapılan hatalar

- `Rgba` nesnesi yerine renk dizesi vermek: önce `parse`'tan geçir.
- Yarı saydam renkleri karıştırıp tarayıcının önceden çarpılmış sonucunu beklemek: alfa kendi kanalı olarak karıştırılır.
- 0–1 dışı `t` değerlerini kendin sıkıştırmadan kullanmak.
- Ad genel; `march/ui` ayrıca `parse` ve `format` dışa aktarır. Çakışırsa takma adla içe aktar.
