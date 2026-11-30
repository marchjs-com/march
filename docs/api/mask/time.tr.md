`time(options?)`, saat için bir `date()` maskesidir: `HH:mm` (24 saat), `seconds: true` ile `HH:mm:ss`. Kişi
yazarken saat 23'te, dakika 59'da durur, saat alanındaki tek `3` `03` olur ve bağlanan değer `"09:30"` gibi ISO saat
metnidir.

## Ne zaman kullanılır

- Çalışma saatleri, alarmlar, bir günün süreleri: **time**.
- Tarih de varsa: `dateTime()`. Yalnız tarih: `date()`.
- AM/PM'li 12 saatlik düzen yoktur: bu maske 24 saatliktir.

## Parametreler

- `seconds` — saniye ekler. Varsayılan `false`.
- `min`, `max` — `"HH:mm"` metni olarak sınırlar (`"08:00"`, `"18:30"`); metin olarak karşılaştırılır.
- `locale`, `template`, `autocomplete`, `name` — `date()`'teki gibi (ipucu harfleri dile uyar: Türkçede `SS:DD`).

## Dönüş değeri

`"date"` türünde bir `Mask`; `toValue`'su `"HH:mm"` (saniyeyle `"HH:mm:ss"`) verir, tamamlanana dek `null`.

## Örnek

```tsx
import { time } from "march/mask";
import { TextInput } from "march/ui";

function OpeningHours() {
  let $from = "";   // "09:00"
  let $to = "";
  return <div class="row">
    <TextInput aria-label="Opens" bind:value={$from} mask={time({ max: "12:00" })} maskValue="parsed" />
    <TextInput aria-label="Closes" bind:value={$to} mask={time({ min: "12:00" })} maskValue="parsed" />
  </div>;
}
```

## Sık yapılan hatalar

- `"9:5"`'in kabul edileceğini sanmak: dakika iki rakam ister; yalnız saatin tek rakamı sıfırla tamamlanır.
- `format` geçirmek: işlev onu kendisi belirler.
