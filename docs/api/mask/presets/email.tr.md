`email()` e-posta adresi alanı için bir maskedir. Telefon maskesi gibi metni yeniden biçimlemez; boşlukları dışarıda
tutar, uzunluğu sınırlar ve biten metin adrese benzemiyorsa ileti verir.

## Ne zaman kullanılır

- Kullanıcı yazarken biçimin denetlenmesini istediğin e-posta alanı: **email**.
- Yalnızca klavye ve otomatik doldurma ipucu, denetimsiz: `TextInput type="email"`.
- Denetimin tek başına (sunucu, boru hattı): `march/mask/validators`'taki `email`.

## Nasıl çalışır

Bir metin maskesidir. Boşluk dışındaki her karakter kabul edilir, en çok 254 karakter (adres sınırı). Klavye e-posta
klavyesidir (`inputmode="email"`), otomatik doldurma ipucu `email`'dir. "Enter a valid email address" hatası doğrulayıcıdan
gelir: tek `@`, öncesinde bir şey, noktalı bir alan adı ve en az iki karakterlik üst düzey parça; boşluk, tırnak, köşeli
ya da yuvarlak parantez ve `..` olmaz. Denetimi geçince alan tamamlanmış sayılır.

Alan adı (son `@`'ten sonrası) alan adları büyük-küçük harfe duyarsız olduğu için yazılırken küçük harfe çevrilir;
`@`'ten öncesi yazıldığı gibi kalır. Yalnızca biçimi denetler, adresin var olduğunu asla.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { email } from "march/mask/presets";

export function Signup() {
  let $mail = "";
  return (
    <Field label="E-posta">
      <TextInput bind:value={$mail} mask={email()} />
    </Field>
  );
}
```

## Sık yapılan hatalar

- `@`'ten öncesinin de küçük harfe çevrilmesini beklemek: yalnızca alan adı çevrilir; yerel kısmı yazıldığı gibi karşılaştır.
- Geçerli biçimi ulaşılabilir adres saymak; adrese bir ileti göndererek doğrula.
