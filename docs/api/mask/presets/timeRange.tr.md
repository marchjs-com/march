`timeRange()` tek alanda günün iki saatini, başlangıç ve bitişi, 24 saatlik düzende `09:00 – 17:30` olarak yazar. Bitişin
başlangıçtan sonra olmasını sağlar.

## Ne zaman kullanılır

- Çalışma saatleri, vardiya, randevu aralığı tek alanda: **timeRange**.
- Tek saat: `march/mask`'ten `time()`. Saat yerine süre: **duration**.

## Nasıl çalışır

`HH:mm – HH:mm` biçimli bir tarih maskesidir. Rakamlar yazılır; iki noktalar ve boşluklu tire kendiliğinden belirir; saat
yazarken 23, dakika 59 ile sınırlanır ve alanı başlatamayacak tek rakam başına sıfır alır (saatin ilk hanesi `9` → `09`).
Ham değer sekiz rakamdır (`"09001730"`).

Sekiz rakam dolunca `check` iki saati karşılaştırır: bitiş başlangıçtan kesinlikle sonra olmalıdır, değilse ileti "The end
must be after the start" olur. Yani `09:00 – 09:00` ve gece yarısını aşan aralıklar (`22:00 – 02:00`) hatadır.

`maskValue="parsed"` ile değer `["09:00", "17:30"]` dizisidir, alan tamamlanana kadar `null`. Değer atarken de böyle bir
dizi kullanılır. İpucu `HH:MM – HH:MM`'dir.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { timeRange } from "march/mask/presets";

export function Hours() {
  let $hours: string[] | null = ["09:00", "17:30"];
  return (
    <Field label="Çalışma saatleri">
      <TextInput bind:value={$hours} mask={timeRange()} maskValue="parsed" />
    </Field>
  );
}
```

## Sık yapılan hatalar

- Gece yarısından sonra biten vardiya için kullanmak; bitiş aynı gün içinde daha geç olmalıdır.
- Ham değeri okumak; saklamak istediğin şey ayrıştırılmış çifttir.
