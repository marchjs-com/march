`formatCount(n, format?, loc?)`, bir sayıyı gösterge paneli ya da sosyal sayaç gibi yazar: `1234` `"1.2K"`, `2_500_000`
`"2.5M"` olur, küçük sayılar olduğu gibi kalır. Etkin dili izler (Türkçe `"1,2 B"` yazar). Takipçi sayıları, görüntülenmeler,
rozetler ve uzun bir sayının sığmayacağı ya da gürültü yapacağı her yer için kullanın.

## Ne zaman kullanılır

- Kısa sayaçlar: beğeniler, indirmeler, istatistik kartları: `formatCount(views)`.
- Basamak gruplamalı tam sayılar ("1.234.567"): `formatCount(n, "full")`.
- Yüzde, para birimi ya da sabit ondalık: Intl seçeneklerini verin, `formatCount(0.256, { format: { style: "percent" }, decimals: 1 })`.
- Bir form alanında ya da veri tablosu hücresinde para: `money` / `number` boru işlevleri ya da `MoneyInput` kullanın.

## Parametreler

- `n`: sayı. Negatifler çalışır; kısa kip mutlak değeri 1000 ve üzeri olunca devreye girer.
- `format`: `"compact"` (varsayılan), `"full"` ya da bir nesne:
  - `"compact"`: 1000'in altında sayı bütün gösterilir, 1000'den itibaren etkin yerel ayara göre kısaltılır (`1.2K`, `3.4M`).
  - `"full"`: her basamak, yerel ayara göre gruplanmış (`1,234,567`; Türkçede `1.234.567`).
  - `{ format, decimals }`: `format` herhangi bir `Intl.NumberFormat` seçeneğidir (`style`, `currency`, `notation`…);
    `decimals` ondalık basamak sayısını sabitler (siz vermezseniz 0, yani `1234.5` `1,235` görünür).
- `loc`: etkin olanın yerine kullanılacak yerel ayar etiketi (`"en-US"`, `"de"`). Yalnız nesne biçiminde geçerlidir;
  metin biçimleri her zaman etkin yerel ayarı izler.

## Dönüş değeri

Bir metin. Yalnız gösterim içindir; sıralama ve hesap için sayının kendisini saklayın.

## Örnek

```tsx
import { formatCount } from "march/ui";

formatCount(842);                                       // "842"
formatCount(1234);                                      // "1.2K"  (Turkish locale: "1,2 B")
formatCount(1234567);                                   // "1.2M"
formatCount(1234567, "full");                           // "1,234,567"
formatCount(0.256, { format: { style: "percent" }, decimals: 1 });            // "25.6%"
formatCount(1999.5, { format: { style: "currency", currency: "USD" }, decimals: 2 }, "en-US"); // "$1,999.50"

// A stat tile in March JSX
let $views = 48200;
const Views = () => <strong>{() => formatCount($views)}</strong>;
```

## Sık yapılan hatalar

- Kısa kipte ondalığın ayarlanabilir olmasını beklemek: `"compact"` metni yerel ayarın kısa biçimini kullanır; denetim
  için nesne biçimini `format: { notation: "compact", maximumFractionDigits: 1 }` ile kullanın.
- `"compact"` ya da `"full"` ile `loc` vermek: orada yok sayılır.
- Sonucu hesap için yuvarlama aracı sanmak: çıktı metindir.
