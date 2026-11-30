`tcKimlikNo()` T.C. kimlik numarası için maskedir: on bir rakam, ilki sıfır olmayan, iki kontrol hanesi doğrulanan. Numaranın
kendi sağlama toplamı vardır; bu yüzden yazım hatalarının çoğu anında yakalanır.

## Ne zaman kullanılır

- Türk vatandaşının kimlik numarasını isteyen form (banka, e-devlet, İK sistemi): **tcKimlikNo**.
- Şirketin vergi numarası: **vknNo**. Diğer ulusal numaralar: bir `pattern()` ve gereken doğrulayıcıyı yaz.

## Nasıl çalışır

Desen `99999999999`'dur: on bir rakam, sayısal klavye, otomatik doldurma kapalı (tarayıcı numara önermesin). Baştaki `0`
yazılırken reddedilir. On bir rakam dolunca denetim iki kontrol hanesini hesaplar (10. hane tek sıradaki rakamların toplamının
yediyle çarpımı eksi çift sıradakiler, 11. hane ilk on rakamın toplamı; ikisi de mod 10); yanlış numara "Invalid identity
number" verir. Boşluklu ya da noktalı yapıştırılan metin yalnızca rakam alan yuvalarla temizlenir.

Ham değer on bir rakamdır; ipucu `11`'dir. Denetimi geçmek numaranın düzgün biçimli olduğunu gösterir. Kişinin var olduğunu
ya da numaranın ona ait olduğunu göstermez; bunun için resmi bir hizmet (KPS) gerekir.

Numarayı gelişigüzel günlüğe yazma ya da saklama: kişisel veridir.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { tcKimlikNo } from "march/mask/presets";

export function Applicant() {
  let $tc = ""; // e.g. 10000000146 is a well-formed number
  return (
    <Field label="T.C. Kimlik No">
      <TextInput bind:value={$tc} mask={tcKimlikNo()} />
    </Field>
  );
}
```

## Sık yapılan hatalar

- Denetimi geçen numarayı doğrulanmış kimlik saymak.
- Numarayı URL'lerde ya da günlüklerde tanımlayıcı olarak kullanmak.
