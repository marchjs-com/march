`vknNo()` Türkiye vergi kimlik numarası (VKN) için maskedir: kontrol hanesi doğrulanan on rakam. Şirketlerin ve
şahıs işletmelerinin faturalarda kullandığı numaradır; bu yüzden işletmelere yönelik formların çoğu bunu ister.

## Ne zaman kullanılır

- Fatura, e-fatura ya da şirket formu: **vknNo**.
- Kişinin kimlik numarası (on bir hane): **tcKimlikNo**.
- Sunucuda ya da boru hattında tek başına denetim: `march/mask/validators`'taki `vkn`.

## Nasıl çalışır

Desen `9999999999`'dur: on rakam, sayısal klavye, otomatik doldurma kapalı. Rakam olmayanlar dışında hiçbir şey
reddedilmez. On rakam dolunca `check` VKN algoritmasını çalıştırır ve yanlış son hane "Invalid tax number" verir. Ham değer on
rakamdır, ipucu `10`'dur.

Geçmek numaranın düzgün biçimli olduğu, yazım hatasının büyük olasılıkla yakalandığı anlamına gelir; şirketin var olduğunu
ya da numaranın yanındaki isme ait olduğunu göstermez; bunun için vergi dairesinin hizmetine sor. Şahıslar çoğu zaman
`tcKimlikNo` ile fatura keser; ikisine de açık bir form uzunluktan tahmin yürütmek yerine iki maskeyi bir seçenek
grubuyla sunmalıdır.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { vknNo } from "march/mask/presets";

export function Invoice() {
  let $vkn = ""; // e.g. 1000000018 is a well-formed number
  return (
    <Field label="Vergi numarası (VKN)">
      <TextInput bind:value={$vkn} mask={vknNo()} />
    </Field>
  );
}
```

## Sık yapılan hatalar

- 11 haneli kimlik numarasının geçmesini beklemek; o başka bir maskedir.
- Denetimi geçmeyi şirketin kayıtlı olduğunun kanıtı saymak.
