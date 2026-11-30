`maskInfo(value, spec)`, bir değerle ilgili her soruyu tek çağrıda yanıtlar: görünen metin, ham değer, tamam olup
olmadığı, maskenin hata iletisi ve ayrıştırılmış değer. İzlenecek girdinin olmadığı yerler içindir: sunucuda kayıtlı bir
telefonu doğrulamak, CSV içe aktarma, özel bir özet kartı.

## Ne zaman kullanılır

- Girdi dışında bir değeri doğrulamak ya da incelemek: **maskInfo**.
- Yalnız görünen metin: `formatMask`. Yalnız ham değer: `unmask`.
- Girdinin canlı durumu: `maskInput`'un `state()`'i ya da `TextInput`'ta `onMaskState`.

## Parametreler

- `value` — ham, maskeli ya da herhangi bir metin; `null` / `undefined` boş sayılır.
- `spec` — herhangi bir `MaskSpec`.

## Dönüş değeri

Şu alanlara sahip bir nesne:

- `text` — görünen metin; `raw` — ham değer; `complete` — tüm zorunlu yuvalar dolu (sayıda: ayrıştırılabiliyor).
- `pos` ve `rest` — her ham karakterin `text` içindeki yeri ve hâlâ boş şablon (girdi denetleyicileri kullanır).
- `error` — maskenin `check` iletisi (Luhn hatası, olanaksız tarih, aralık dışı sayı) ya da `null`. Maskede `check`
  varsa eksik değer için de hesaplanır; `date()` gibi maskeler değer tamamlanana dek `null` döner.
- `value` — `maskValue="parsed"`'ın vereceği: `number()` için `Number`, `date()` için ISO metni, diğerlerinde ham metin.

## Örnek

```ts
import { maskInfo, date, number } from "march/mask";

const d = maskInfo("31.02.2026", date({ format: "DD.MM.YYYY" }));
d.complete;   // false: 31 February is refused, the digits that fit are kept
d.value;      // null

const n = maskInfo("1.234,5", number({ decimals: 2, locale: "tr" }));
n.text;       // "1.234,5"
n.value;      // 1234.5
n.error;      // null

if (!maskInfo(row.phone, "(999) 999 99 99").complete) flag(row);
```

## Sık yapılan hatalar

- `error`'u "geçersiz" diye okumak: eksik değerde de `null`'dır. `complete`'e de bakın.
- Değeri düzelteceğini sanmak: yalnız bildirir; hata fırlatmaz, değiştirmez.
