`phone()` her ülke için telefon maskesidir. Numarayı o ülkenin gruplamasıyla yazar ve değer olarak standart uluslararası
numarayı (E.164, `+447700900123` gibi) verir. Ülke vermezsen uluslararası bir alandır; kullanıcının yazdığı telefon kodu
gruplamayı belirler.

## Ne zaman kullanılır

- Birkaç ülkeli ya da ülkesi başka alandan seçilen telefon alanı: **phone**.
- Yalnız Türkiye numaraları: **phoneTR**; yüklenecek veri yoktur.

## Nasıl çalışır

Yaklaşık 50 ülkenin biçimi, `loadPhoneFormats()` ile istendiğinde yüklenen ayrı küçük bir parçadadır; `phone()` yüklemeyi
kendisi başlatır. Tablo gelene kadar rakamlar `999 999 999 999[999]` gibi gruplanır ve tablo gelince alan yeniden
biçimlenir (`mask.ready`). Tabloda olmayan ülke genel gruplarda kalır.

`country` (`"GB"` gibi ISO kodu ya da `"+44"` gibi telefon kodu) ile kullanıcı ulusal numarayı yazar: `07700 900123`,
`7700 900123` görünür, çünkü baştaki `0` yok sayılır; yapıştırılan `+44…` ya da `0044…`'ün kodu atılır.
`maskValue="parsed"` ile değer `"+447700900123"`'tür. `state.name` ülkedir.

`country` olmadan alan `+` ve telefon koduyla başlar: eşleşen en uzun kod ülkeyi belirler (`+1` US, `+7` RU okunur;
Kanada ve Kazakistan bu kodları paylaşır). Ham değer kodu içerir, ayrıştırılmış değer `"+" + raw`'dır. İpucu `+90 555 123 45 67`.

`check`, numara tamamlanıp en az altı rakama ulaşana kadar "Enter a valid phone number" der. Tamamlanmış olmak yalnızca
gruplamanın dolması demektir; hangi numaraların var olduğunu bilmez.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { phone } from "march/mask/presets";

export function Contact() {
  let $mobile = ""; // "+447700900123" because of maskValue="parsed"
  return (
    <Field label="Cep telefonu">
      <TextInput bind:value={$mobile} mask={phone({ country: "GB" })} maskValue="parsed" />
    </Field>
  );
}
```

## Sık yapılan hatalar

- Ülkeyi küçük harf ve boşlukla vermek; `"GB"` ya da `"+44"` kullan.
- Ham değeri (ulusal rakamlar) saklamak: ülke kaybolmasın diye ayrıştırılmış E.164 metnini sakla.
