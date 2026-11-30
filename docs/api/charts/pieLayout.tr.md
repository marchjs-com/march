`pieLayout(values, options?)`, bir pastanın açılarını hesaplar: her değer için diliminin nerede başlayıp bittiğini ve
toplamdaki payını döndürür. `PieChart` dilimlerini yerleştirmek için bunu çağırır; kendi SVG'nle bir pasta, halka
gösterge ya da başka bir radyal yerleşim çizerken aynı hesabı istersen sen de çağırabilirsin.

## Parametreler

- `values` — sayılar, dilim başına bir tane. Negatif ve sayı olmayan girdiler (`null`, `"abc"`) 0 sayılır.
- `options.padAngle` — dilimler arası boşluk, radyan (varsayılan 0). Her dilim iki ucundan boşluğun yarısı kadar
  kırpılır; kendi açısının yarısından fazla kırpılmaz. Tek bir dilim tüm daireyse (pay 1) hiçbir şey kırpılmaz.

## Dönüş değeri

Her değer için aynı sırada bir girdi içeren dizi:

- `start`, `end` — radyan cinsinden açılar; saat 12'den saat yönünde ölçülür; tam daire 2π'dir (yaklaşık 6.283).
- `value` — temizlenmiş değer (asla negatif değil).
- `share` — `value / toplam`, 0 ile 1 arası. Toplam 0 ise her pay 0 ve her açı 0'dır.

Bir girdiyi yol `d` özniteliğine çevirmek için aynı modülün dışa aktardığı SVG yardımcısı `arcPath` var.

## Örnek

```ts
import { pieLayout } from "march/charts";

const slices = pieLayout([50, 30, 20, -5]);
// [
//   { start: 0,       end: 3.1416, value: 50, share: 0.5 },
//   { start: 3.1416,  end: 5.0265, value: 30, share: 0.3 },
//   { start: 5.0265,  end: 6.2832, value: 20, share: 0.2 },
//   { start: 6.2832,  end: 6.2832, value:  0, share: 0   },  // -5 is treated as 0
// ]

// A small gap between slices, e.g. for a donut
const spaced = pieLayout([1, 1, 1], { padAngle: 0.05 });
const middle = (spaced[0]!.start + spaced[0]!.end) / 2; // where to put a label
```

## Sık yapılan hatalar

- Açıları derece sanmak: radyandır.
- 0'ın matematikteki gibi sağda (saat 3) olmasını beklemek: 0 yukarıdadır ve yön saat yönüdür.
- Tek dilimli pastada `padAngle` vermek: tam daire tasarım gereği bütün kalır.
