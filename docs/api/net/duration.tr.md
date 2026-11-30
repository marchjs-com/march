`duration(value)`, insan dostu bir süreyi milisaniyeye çevirir. `cache: "5m"` ve `maxAge: "1d"` gibi seçenekler böyle
okunur; kendi ayarlarının da aynı gösterimi kabul etmesi için kullanabilirsin.

## Parametreler ve dönüş değeri

- `value` — bir sayı (olduğu gibi döner, zaten milisaniyedir) ya da bir sayı ve isteğe bağlı birimden oluşan dize:
  `"500"` / `"500ms"`, `"30s"`, `"5m"`, `"1h"`, `"1d"`. Ondalık çalışır (`"1.5h"`); çevresindeki ya da arasındaki
  boşluklar hoş görülür (`"5 m"`). Birimsiz sayı milisaniye demektir.
- `null`, `undefined`, `""` ve eşleşmeyen her şey (örneğin `"5 minutes"`, `"abc"`) `0` döndürür; asla fırlatmaz.
- Milisaniye döndürür. Birimler: `ms` = 1, `s` = 1000, `m` = 60 000, `h` = 3 600 000, `d` = 86 400 000.

`0` çoğu zaman "kapalı" demektir: `cache: 0` o istek için önbelleği kapatır.

## Örnek

```ts
import { duration } from "march/net";

duration("30s");       // 30000
duration("5m");        // 300000
duration("1.5h");      // 5400000
duration(250);         // 250
duration("2 days");    // 0  (unit not recognized: only ms, s, m, h, d)

// Accept the same notation in your own option
export function staleAfter(opts: { staleAfter?: number | string }) {
  return duration(opts.staleAfter ?? "10m");
}
```

## Sık yapılan hatalar

- `"5min"` ya da `"5 minutes"` yazmak: yalnız `ms`, `s`, `m`, `h`, `d` birimdir; gerisi sessizce `0` olur ve bu çoğu zaman
  özelliği kapatır.
- `"5m"`'in 5 ay demek olmasını ya da `"5M"`'in çalışmasını beklemek: `m` dakikadır ve birimler küçük harftir.
