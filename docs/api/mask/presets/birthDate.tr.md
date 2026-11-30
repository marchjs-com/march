`birthDate()` doğum tarihi alanı için bir tarih maskesidir. `date()` maskesine iki ayar hazır verilmiş hâlidir:
tarayıcının kayıtlı doğum gününü önerebilmesi için `bday` otomatik doldurma ipucu ve izin verilen en geç değer olarak
bugün; yani gelecekteki bir tarih hata sayılır.

## Ne zaman kullanılır

- Doğum tarihi ya da ileride olamayacak herhangi bir tarih: **birthDate**.
- Kendi seçtiğin aralıkta bir tarih (randevu, son tarih): **dateField** ya da `date({ min, max })`.

## Nasıl çalışır

Alan sırası uygulamanın diline uyar (Türkçede `GG.AA.YYYY`, İngilizcede `MM/DD/YYYY`); değiştirmek için `locale` ya da
`format` ver. Yazarken her alan denetlenir: 12'den büyük ay ya da o ayda olmayan gün reddedilir, alanı başlatamayacak
tek rakam başına sıfır alır (günde `4` yazınca `04` olur). Tüm alanlar dolunca maske tarihi `max` ile karşılaştırır;
daha geç bir tarih "Too late" iletisini verir. `min` seçeneklerde durur (`max` dışında `DateMaskOptions`'ın hepsi).

Ayrıştırılmış değer (`maskValue="parsed"`) ISO metin `"1990-04-23"`, ham değer ise rakamlardır: `"23041990"`.
"Bugün" `birthDate()` çağrıldığı anda bir kez alınır; maskeyi form açılırken oluştur, günlerce açık kalan bir sayfada
modül yüklenirken değil.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { birthDate } from "march/mask/presets";

export function Profile() {
  let $born = ""; // ISO date because of maskValue="parsed"
  return (
    <Field label="Doğum tarihi">
      <TextInput bind:value={$born} mask={birthDate({ min: "1900-01-01" })} maskValue="parsed" />
    </Field>
  );
}
```

## Sık yapılan hatalar

- Ham değeri sunucuya göndermek: yalnızca dilin sırasındaki rakamlardır. ISO tarih için `maskValue="parsed"` kullan.
- `max`'ı kendin vermeye çalışmak: seçenek türde yoktur; bunun için `dateField({ max })` kullan.
