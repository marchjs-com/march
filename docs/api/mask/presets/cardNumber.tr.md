`cardNumber()` kart numarasını kartın üstündeki gruplarla yazdırır ve Luhn algoritmasıyla denetler. Kart markasını ilk
rakamlardan tanır ve gruplamayı ona göre değiştirir. Yalnızca biçimlendirir; ödeme yapılmaz, sayfadan hiçbir şey çıkmaz.

## Ne zaman kullanılır

- Kart formundaki numara alanı: **cardNumber**; yanında **cardExpiry** ve **cardCvc**.
- Kendi Luhn denetimli başka bir numara: `pattern(…, { check })` ile `march/mask/validators`'taki `luhn`.

## Nasıl çalışır

Dinamik bir maskedir: ilk rakamlar dokuz desenden birini seçer, ilk eşleşen kazanır. American Express (`34`, `37`)
`4-6-5`'tir (15 hane); Diners Club (`300`–`305`, `36`, `38`, `39`) `4-6-4` ve en çok üç hane daha; Visa (`4`),
Discover, UnionPay (`62`), JCB (`35`) ve Maestro dörderli gruplarla 16–19 hane alır; Mastercard (`51`–`55`, `22`–`27`) ve
Troy (`9792`) tam 16 hane. Tanınmayan başlangıç dörderli 16–19 haneye düşer.

Ham değer boşluksuz rakamlardır. `check` tam değerde ve odak çıkınca çalışır: Luhn'u geçemeyen numara "Invalid card
number" verir. Marka maskenin adıdır: `onMaskState={(s) => s.name}` `"visa"`, `"amex"`, `"mastercard"`… döndürür
(tanınmayan başlangıçta boş); logo göstermek için kullanışlıdır.

Luhn yalnızca yazım hatalarını yakalar. Kartın var olduğunu ya da bakiyesini kanıtlamaz; bunu ödeme sağlayıcısı belirler.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { cardNumber } from "march/mask/presets";

export function CardNumber() {
  let $number = "";
  let $brand = "";
  return (
    <Field label={`Kart numarası ${$brand}`}>
      <TextInput bind:value={$number} mask={cardNumber()} onMaskState={(s) => ($brand = s.name ?? "")} />
    </Field>
  );
}
```

## Sık yapılan hatalar

- Boşluklu metni sağlayıcıya göndermek: ham değeri (yalnız rakam) bağla ya da boşlukları sil.
- Luhn'u geçmeyi kartın gerçek olduğunun kanıtı saymak.
