`licenseKey()` ürün ya da lisans anahtarı için maskedir: tirelerle birleşen büyük harf ve rakam grupları, örneğin
`ABCDE-12345-FGHIJ-67890`. Kullanıcı yalnızca karakterleri yazar; tireler kendiliğinden belirir.

## Ne zaman kullanılır

- Sabit biçimli yazılım lisansı, kupon ya da etkinleştirme anahtarı: **licenseKey**.
- Gruplarında başka simgeler ya da uzunluklar olan anahtar: desen yaz, `pattern("XXXX-XXXX", { tokens: { X } })`.
- Kısa sayısal kod: **otp**.

## Nasıl çalışır

Biçimi `groups` (varsayılan 4) ve `size` (varsayılan 5) belirler: `licenseKey()` `XXXXX-XXXXX-XXXXX-XXXXX`'tir, 20
karakter. `licenseKey({ groups: 3, size: 4 })` `XXXX-XXXX-XXXX` olur. Her yuva `a-z` harfi ya da rakam alır; yazılan
harf büyür (`a` → `A`), başka her şey reddedilir. Tireler sabit karakterdir: tireli ya da tiresiz yapıştırılan metin aynı
okunur. İpucu biçimin kendisidir. Her yuva dolunca alan tamamdır.

Ham değer tiresiz karakterlerdir (`"ABCDE12345…"`); biçimin ötesinde denetim yoktur, çünkü hangi anahtarların gerçek
olduğunu yalnızca sunucun bilir.

Büyütme İngilizce kurallarıyla yapılır (`locale: "en"`), Türkçe `i` bu yüzden `İ` olmaz.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { licenseKey } from "march/mask/presets";

export function Activate() {
  let $key = "";
  return (
    <Field label="Lisans anahtarı">
      <TextInput bind:value={$key} mask={licenseKey({ groups: 4, size: 5 })} maskPlaceholder="eager" />
    </Field>
  );
}
```

## Sık yapılan hatalar

- Tireli metni anahtarı tiresiz saklayan sunucuya (ya da tersine) göndermek; ham ya da maskeli değerden birini seçip hep
  onu kullan.
- `ç`, `ş` gibi harflerin kabul edileceğini sanmak: yalnızca `a-z` ve rakamlar kabul edilir.
