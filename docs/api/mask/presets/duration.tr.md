`duration()` süre girmek için bir maskedir ve mutfak zamanlayıcısı gibi çalışır: rakamlar sağdan girer, birim
etiketlerini maske etrafına çizer. `1`, `3`, `0` yazınca `1 sa 30 dk` görünür. Sakladığın değer düz bir sayıdır.

## Ne zaman kullanılır

- Bir süre: toplantı, video, antrenman: **duration**.
- Günün saati (`09:30`) ya da başlangıç-bitiş: `time()` ya da **timeRange**.

## Nasıl çalışır

Ham değer yazılan rakamlardır. Son iki rakam dakika, öncesi saattir; `seconds: true` ile son ikisi saniye, önceki ikisi
dakika, kalanı saattir. Tek grup en küçük birimi alır: `45` → `45 dk` (saniyeli kipte `45 sn`). Baştaki sıfırlar atılır.
59'dan büyük dakika ya da saniye "Minutes and seconds go up to 59" iletisini verir. `maxHours` (varsayılan 999) saat
bölümünün uzunluğunu sınırlar.

Etiketler maske oluşturulurken dilden gelir: Türkçe `sa dk sn`, Almanca `Std Min s`, Fransızca `h min s`, İngilizce ve
diğer tüm diller `h m s`. Kendi etiketlerin için `labels: ["h", "min", "sec"]` ver. Klavye sayısaldır.

`maskValue="parsed"` ile değer dakika sayısıdır (`"130"` → `90`), `seconds: true` ile saniye. Boş alan `null` verir.
Değer atamak ters yönde çalışır: `90` → `1 sa 30 dk`.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { duration } from "march/mask/presets";

export function Meeting() {
  let $minutes: number | null = 90; // shows "1 sa 30 dk" in Turkish
  return (
    <Field label="Süre">
      <TextInput bind:value={$minutes} mask={duration({ maxHours: 24 })} maskValue="parsed" />
    </Field>
  );
}
```

## Sık yapılan hatalar

- "1:30" yazıp saat ve dakika beklemek: iki nokta yok sayılır; `130` yaz.
- Değerin dakika olduğunu unutmak; `seconds: true` yoksa milisaniye ya da saniye değildir.
