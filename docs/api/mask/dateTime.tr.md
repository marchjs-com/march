`dateTime(options?)`, tek alanda tarih ve saat için bir `date()` maskesidir: dilin tarih sırası, bir boşluk, sonra
`HH:mm` (Türkçede `DD.MM.YYYY HH:mm`). `seconds: true` ile sonu `HH:mm:ss` olur. Bağlanan değer
`"2026-03-14T09:30"` biçiminde ISO metnidir.

## Ne zaman kullanılır

- Bir zaman noktası için tek alan (randevu, kayıt saati): **dateTime**.
- Yalnız tarih: `date()`. Yalnız saat: `time()`.
- Tarih ve saat için iki ayrı alan: iki maske, ISO değerlerini kendiniz birleştirirsiniz.

## Parametreler

`date()`'in `format` dışındaki her şeyi (o sizin için kurulur):

- `seconds` — `:ss` ekler. Varsayılan `false`.
- `locale` — tarih bölümünün sırası ve ipucu harfleri (varsayılan: uygulama dili).
- `min`, `max` — `"2026-03-01T08:00"` gibi ISO sınırları.
- `template`, `autocomplete`, `name` — `date()`'teki gibi.

## Dönüş değeri

`"date"` türünde bir `Mask`. `toValue`'su `"YYYY-MM-DDTHH:mm"` (saniyeyle `:ss`) verir, bitene dek `null`.

## Örnek

```tsx
import { dateTime } from "march/mask";
import { TextInput } from "march/ui";

function Appointment() {
  let $when = "";    // "2026-03-14T09:30"
  return <TextInput
    aria-label="Appointment"
    bind:value={$when}
    mask={dateTime({ min: "2026-03-01T08:00", locale: "tr" })}   // "DD.MM.YYYY HH:mm"
    maskValue="parsed"
  />;
}
```

## Sık yapılan hatalar

- `format` geçirmek: yok sayılır (tür izin vermez). Özel düzen için `date({ format })` kullanın.
- ISO değeri saat dilimi olmadan `new Date(...)` ile karşılaştırmak: değerin saat dilimi yoktur; kişinin yazdığı metindir.
