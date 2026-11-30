`drumText(n, digits, decimals, mark = ".")` bir sayıyı Odometer'ın çarklarında gösterdiği metne çevirir: başı sıfırla
doldurulmuş tam olarak `digits` tam sayı karakteri, ardından (`decimals > 0` ise) ondalık `mark` işareti ve
`decimals` kesir karakteri. Sayı biçimlendirmesi gibi değil, mekanik bir sayaç gibi davranır: sığmayan yüksek
basamaklar atılır (sayaç başa dönmüştür) ve kesir kesilir, asla yukarı yuvarlanmaz.

## Ne zaman kullanılır

Odometer onu senin yerine çağırır. Kendi sayacını çiziyorsan (canvas, SVG, yazdırılan fiş) ve yanındaki Odometer'la
birebir aynı okunsun istiyorsan ya da bir Odometer'ın ne göstereceğini test ediyorsan kendin kullan. Normal sayı
gösterimi için yuvarlayan, binlik ayıran ve işaretleri bilen `Intl.NumberFormat` kullan.

## Parametreler

- `n` — sayı. Mutlak değeri kullanılır: işaret bir çark değildir (Odometer "−"'yi ayrıca çizer). Sayı olmayan değer 0
  sayılır.
- `digits` — kaç tam sayı çarkı. Tam kısım `10 ** digits` modunda alınır ve sıfırla doldurulur.
- `decimals` — kaç kesir çarkı; yoksa `0`.
- `mark` — aralarındaki ondalık işareti. Varsayılan `"."`; sayfanın dili için `decimalMark()` ver.

## Dönüş değeri

`digits` uzunluğunda (ondalık varsa artı `1 + decimals`) bir metin. Yalnızca rakamlar ve işaret; gruplama yok, işaret
yok.

## Örnek

```ts
import { drumText, decimalMark } from "march/data";

drumText(1234.56, 6, 1);          // "001234.5"  (truncated, not rounded)
drumText(1234567, 6, 0);          // "234567"    (rolled over past six drums)
drumText(-42.99, 4, 2, ",");      // "0042,99"   (no sign)
drumText(9.999, 3, 2);            // "009.99"

// a receipt line that matches the on-screen counter, in the page's language
const line = `Meter: ${drumText(reading, 6, 1, decimalMark())} kWh`;
```

## Sık yapılan hatalar

- Yuvarlama beklemek (`9.96` → `"10.0"`): çark onda biri ancak geçilince gösterir; `"9.9"` alırsın.
- İnsanların tutar olarak okuduğu fiyat ya da toplamlarda kullanmak: yüksek basamakları sessizce atar ve işaret
  göstermez.
- İşareti unutmak: `decimals > 0` iken varsayılan, sayfanın dili ne olursa olsun `"."`'dır.
