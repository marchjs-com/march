`unit()` ölçü birimli miktar için maskedir: `12 kg`, `5 km/sa`, `20 °C`. Birimi sen adlandırırsın; maske onu uygulama dilinde
sayının arkasına (ya da dilin koyduğu yere, önüne) yazar.

## Ne zaman kullanılır

- Ağırlık, uzunluk, hız, sıcaklık, veri boyutu: **unit**.
- Para: **money**. Yüzde: **percent**. Çıplak sayı ya da kendi eki: `number({ suffix })`.

## Nasıl çalışır

`unit("kilogram")` ilk argümanı bir ECMAScript `Intl` birim tanımlayıcısı olarak alır (`kilogram`, `kilometer-per-hour`,
`celsius`, `megabyte`, `liter`…). Birimin metni dile göre `Intl.NumberFormat`'tan gelir: Türkçede ve İngilizcede `kg`,
diğer dillerde yerel biçim. `display` seçeneği `"short"` (varsayılan), `"long"` (`12 kilogram`) ya da `"narrow"`'dır. Altta
`number()` vardır; `decimals` (varsayılan 0), `min`, `max`, `negative`, `thousands` ve `locale` geçer; birim metni ilk
rakam yazılır yazılmaz görünür.

Ham değer sayı metnidir; `maskValue="parsed"` ile değer sayıdır (`12`), boşken `null`. Birim değerin parçası değildir; birim
değişebiliyorsa onu sayıyla birlikte sakla. `state.name` birim adıdır.

Birim adı `Intl` için geçersizse maske sessizce birimsiz çıplak sayıya döner ve hata atmaz. Dil maske oluşturulurken okunur.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { unit } from "march/mask/presets";

export function Parcel() {
  let $weight: number | null = 12;
  return (
    <Field label="Ağırlık">
      <TextInput
        bind:value={$weight}
        mask={unit("kilogram", { decimals: 1, min: 0 })}
        maskValue="parsed"
      />
    </Field>
  );
}
```

## Sık yapılan hatalar

- Simgeyi (`"kg"`) ad olarak yazmak: uzun tanımlayıcı olmalı, `"kilogram"`.
- Yanlış yazılan birim hiç birim göstermez; yeni birim eklerken metne bak.
