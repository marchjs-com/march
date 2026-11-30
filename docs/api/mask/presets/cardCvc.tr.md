`cardCvc()` ödeme kartının arkasındaki güvenlik kodu (CVC, CVV) için maskedir. Yalnızca rakam alır: üç ya da dört.
Tüm ödeme maskeleri gibi yalnızca biçimlendirir; hiçbir şey gönderilmez ya da çekilmez.

## Ne zaman kullanılır

- Kart numarasının yanındaki kod alanı: **cardCvc**. Numaranın kendisi **cardNumber**, son kullanma tarihi
  **cardExpiry**.
- Başka kısa sayısal kodlar (PIN, doğrulama kodu): **otp**.

## Nasıl çalışır

Seçenek vermezsen desen `999[9]`'dur: üç rakam zorunlu, dördüncüsü isteğe bağlıdır ve alan üçte tamamlanır.
`{ length: 4 }` ile desen tam dört rakamdır (American Express kartları dört basar). Maske sayısal klavyeyi ve
`cc-csc` otomatik doldurma ipucunu ayarlar; ipucu metni `000` ya da `0000`'dır. Ek denetim yoktur: kod dolunca geçerlidir.

Maske kart türünü bilmez, kart numarası alanını okumaz. Amex için dört hane istemek istersen türü `cardNumber()`'dan
(`onMaskState`, `state.name === "amex"`) oku ve uzunluğu kendin ver.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { cardNumber, cardCvc } from "march/mask/presets";

export function CardForm() {
  let $number = "", $cvc = "", $type = "";
  return (
    <>
      <Field label="Kart numarası">
        <TextInput bind:value={$number} mask={cardNumber()} onMaskState={(s) => ($type = s.name ?? "")} />
      </Field>
      <Field label="CVC">
        {/* a new mask when the card type changes: Amex prints four digits */}
        <TextInput bind:value={$cvc} mask={cardCvc({ length: $type === "amex" ? 4 : 3 })} />
      </Field>
    </>
  );
}
```

## Sık yapılan hatalar

- `length: 3`'ün tam üç hane zorunlu kıldığını sanmak: yalnızca `4` özeldir; `3` dahil diğer her çağrı üç ya da dört
  haneye izin verir.
- Kodu saklamak. Ödeme sağlayıcısına gönderilmeli, gerekenden uzun süre durumda tutulmamalıdır.
