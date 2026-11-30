`postalCode()` posta ya da ZIP kodu için, verdiğin ülkenin biçiminde bir maskedir. Posta kodları ülkeden ülkeye çok
değişir; beş rakamdan boşluklu harf-rakam karışımına kadar. Maske her birini kendi biçiminde yazar.

## Ne zaman kullanılır

- Adres formunun posta kodu: **postalCode**, kullanıcının seçtiği ülkeyle.
- Listede olmayan ülke: yine çalışır, gevşek bir desenle (aşağıya bak); ya da kendi `pattern()`'ini yaz.

## Nasıl çalışır

`country` ISO kodudur (varsayılan `"TR"`, senin için büyük harfe çevrilir). Yerleşik biçimler: TR, DE, FR, IT, ES `99999`;
US `99999[-9999]` (ZIP+4 kısmı isteğe bağlı); NL `9999 AA`; BE, AT, CH `9999`; PL `99-999`; PT `9999-999`; SE `999 99`;
JP `999-9999`; CA `A9A 9A9`; BR `99999-999`; IN `999999`; AZ `AZ 9999`, buradaki `AZ` maskenin kendi yazdığı sabit önektir (kullanıcının yazacağı iki harf değil).
`9` rakam, `A` büyük harftir. Diğer her ülke
`*{3,10}` alır: üç ila on harf ya da rakam. Otomatik doldurma ipucu `postal-code`, ipucu metni desen, `state.name` ülke
kodudur.

Yalnızca biçim zorlanır: gerçek kodlarla karşılaştırma yoktur; tam değer sadece dolu değerdir. Ham değer ayraçsız
karakterlerdir.

Kullanıcı ülkeyi değiştirince maskeyi değiştirmek için `mask`'e yeni bir `postalCode({ country })` ver.

## Örnek

```tsx
import { TextInput, Select, Field } from "march/ui";
import { postalCode } from "march/mask/presets";

export function Address() {
  let $country = "US";
  let $zip = "";
  return (
    <>
      <Field label="Ülke">
        <Select bind:value={$country} options={["TR", "US", "NL", "CA"]} />
      </Field>
      <Field label="ZIP">
        <TextInput bind:value={$zip} mask={postalCode({ country: $country })} />
      </Field>
    </>
  );
}
```

## Sık yapılan hatalar

- İngiltere için altı haneli kod beklemek: listede yoktur, gevşek `*{3,10}` desenini alır.
- Ülke değişince eski değeri tutmak; temizle ya da yeniden denetle.
