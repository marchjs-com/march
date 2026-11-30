`mixColor(a, b, t)`, iki CSS rengini karıştırır ve `a`'dan `b`'ye giden yolun `t` kadarındaki rengi verir. Hareket
motorunun bir rengi canlandırırken kullandığı karışımın aynısıdır, düz bir fonksiyon olarak: ısı haritası, kırmızıdan
yeşile giden bir puan, grafik serisi ya da bir sayıdan renk hesapladığın her yer için.

Karışım OKLab'da yapılır; bu, eşit adımların göze de eşit görünmesi için tasarlanmış bir renk uzayıdır. Mavi ile sarıyı
düz sRGB'de karıştırırsan bulanık bir griden geçer; OKLab'da orta nokta temiz kalır.

## Ne zaman kullanılır

- Bir sayıdan (kaydırıcıdaki `t`, bir puan, ilerleme değeri) aradaki tek bir rengi hesaplamak: **mixColor**.
- Bir elemanın rengini zamanla canlandırmak: `{ backgroundColor: ["#e11d48", "#16a34a"] }` ile **animate**; renkler
  algılanır ve aynı biçimde karıştırılır.
- Bir rengin kanallarını okumak (canvas ya da WebGL için): **parseColor**.
- Tarayıcının kendi hesaplayabileceği sabit, yalnızca CSS'lik bir karışım: stil dosyasında `color-mix(in oklab, …)`.

## Nasıl çalışır

İki girdi de `parseColor`'dan geçer; o şunları anlar: onaltılık (`#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`), `rgb()` /
`rgba()`, `oklab()`, `oklch()` ve `transparent`, `black`, `white` sözcükleri. Renkler OKLab'a çevrilir, alfa ile
çarpılır (premultiplied) ve her kanal doğrusal olarak karıştırılır. Bir uç saydamsa alfa ile çarpmak önemlidir:
kırmızıdan `transparent`'a solmak yol boyunca griye dönmez, kırmızı kalır ve yalnızca silikleşir. Sonuç `oklab(L a b)`
metni olarak geri yazılır, alfa 1'den küçükse `/ alfa` eklenir; tarayıcılar renk beklenen her yerde bunu kabul eder.

## Parametreler

- `a` - `t = 0` iken renk.
- `b` - `t = 1` iken renk.
- `t` - karışım miktarı. `0` `a`'yı, `1` `b`'yi, `0.5` ortayı verir. Sınırlanmaz: 0..1 dışı değerler uçların ötesine
  taşar; kullanıcı girdisinden geliyorsa kendin sınırla.

## Dönüş değeri

Bir CSS renk metni, `oklab(...)`. Girdilerden biri ayrıştırıcının bilmediği bir renkse (`hsl()`, `"tomato"` gibi bir ad,
`var(--x)`), karıştırma yapılamaz ve `t < 0.5` ise `a`, değilse `b` döner.

## Örnek

```tsx
import { mixColor } from "march/motion";

// A score from 0 to 100 shown on a colour that goes from red through to green.
function Score(props: { value: number }) {
  const color = () => mixColor("#dc2626", "#16a34a", Math.min(1, Math.max(0, props.value / 100)));
  return <span style={{ color: color() }}>{props.value}</span>;
}
```

## Sık yapılan hatalar

- `hsl(...)`, `var(--brand)` ya da `"red"` gibi bir ad vermek: ayrıştırılmazlar, bu yüzden sonuç ortada `a`'dan `b`'ye
  sıçrar. Onaltılık, `rgb()`, `oklab()` ya da `oklch()` kullan; sözcük olarak yalnızca `transparent`, `black` ve `white`
  kabul edilir.
- Sonucu onaltılık sanmak: bir `oklab()` metnidir. Sayılar gerekiyorsa `parseColor` kullan.
- `t`'yi sınırlamayı unutmak: `1.3` gibi bir değer `b`'nin ötesinde bir renk üretir.
