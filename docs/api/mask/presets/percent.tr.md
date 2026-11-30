`percent()` yüzde için maskedir. İşaret dilin kullandığı yana yazılır (Türkçede `%12,5`, İngilizcede `12.5%`) ve geri
okuduğun sayı yazılan sayıdır.

## Ne zaman kullanılır

- Oran, indirim, vergi: **percent**.
- Para tutarı: **money**. Birimli miktar: **unit**. Başka bir sayı: `march/mask`'ten `number()`.

## Nasıl çalışır

Yüzde işaretini dile göre `Intl.NumberFormat`'tan ön ek ya da son ek olarak alan ve varsayılan olarak `decimals: 2` kullanan
`number()` maskesidir. Ön ek ve son ek hariç tüm `NumberMaskOptions` geçer: `decimals`, `min`, `max`, `negative`,
`locale`… `,` de `.` de ondalığı başlatır; binlikler dilin ayırıcısıyla ayrılır. İşaret ilk rakam yazılır yazılmaz görünür.
`max` onu aşacak rakamı reddeder; `min` odak çıkınca uygulanır. `fixed` olmadan ondalıklar sıfırla doldurulmaz: `12`,
`12%` kalır.

Değer yazılan sayıdır, kesir değil: `maskValue="parsed"` ile `12,5` → `12.5` (`0.125` değil); ham değer `"12.5"` metnidir.
Oran gerekiyorsa 100'e kendin böl. Dil maske oluşturulurken okunur; `state.name` `"percent"`'tir.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { percent } from "march/mask/presets";

export function Discount() {
  let $rate: number | null = 12.5;
  return (
    <Field label="İndirim">
      <TextInput bind:value={$rate} mask={percent({ decimals: 1, min: 0, max: 100 })} maskValue="parsed" />
    </Field>
  );
}
```

## Sık yapılan hatalar

- Ayrıştırılmış değeri 0.125 gibi çarpmak; değer 12.5'tir.
- Seçeneklerde `prefix` ya da `suffix` vermek: tür bunları almaz; dilden gelirler.
