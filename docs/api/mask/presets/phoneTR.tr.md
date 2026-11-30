`phoneTR()` Türkiye telefon numarası için maskedir: `(555) 123 45 67` biçiminde on rakam. `0555…` yazan, `+90 555…`
yapıştıran ya da numarası başka biçimde kayıtlı kişiler için yapılmıştır ve sana tek tip temiz bir uluslararası değer verir.

## Ne zaman kullanılır

- Yalnız Türkiye'ye yönelik form (mağaza, kamu hizmeti): **phoneTR**.
- Birkaç ülke ya da ülke seçici: **phone**.

## Nasıl çalışır

Desen `(999) 999 99 99`'dur: on rakam; parantez, boşluk ve gruplar yazarken eklenir. İlk `0` (alışkanlıkla yazılan
alan kodu öneki) yok sayılır. Yapıştırılan ya da saklanan metin önce temizlenir: `0090…`, `+90…` ve `90…` (12 hane) ülke
kodunu, `0…` (11 hane) baştaki 0'ı kaybeder; `+90 555 123 45 67` ile `05551234567` ikisi de `5551234567` okunur. Maske
ilk rakamın 5 olmasını şart koşmaz, sabit hatlar da uyar. Klavye telefon tuş takımı, otomatik doldurma ipucu
`tel-national`, ipucu metni `(5XX) XXX XX XX`'tir.

`maskValue="parsed"` ile değer `"+905551234567"`'dir, alan boşken boş metin; böyle bir değeri atamak ulusal biçimi geri
gösterir. Ham değer on rakamdır. On rakam gelene kadar `check` "Enter a valid phone number" der. `state.name` `"TR"`'dir.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { phoneTR } from "march/mask/presets";

export function Customer() {
  let $tel = ""; // "+905551234567"
  return (
    <Field label="Telefon">
      <TextInput bind:value={$tel} mask={phoneTR()} maskValue="parsed" />
    </Field>
  );
}
```

## Sık yapılan hatalar

- `+90`'ı alana elle yazmaya çalışmak: rakamları yaz; yapıştırma çalışır, artı işaretini yazmak çalışmaz.
- Maskeli metni saklamak; `+90`'lı değeri sakla.
