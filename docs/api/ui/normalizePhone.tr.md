`normalizePhone(raw, country?)`, bir telefon numarasını kişinin yazdığı ya da yapıştırdığı hâliyle —
`"0 (532) 111-22-33"`, `"0044 20 7946 0000"`, `"+90 532 111 22 33"` — `+` ve rakamlardan oluşan tek bir standart metne
(`"+905321112233"`) çevirir. `PhoneInput`'un sakladığı biçimi düz bir işlev olarak üretir; kuralı bileşenin dışında da
uygulayabilmen için dışa aktarılır: kişileri CSV'den içe aktarırken, iki numarayı karşılaştırmadan önce ya da eski
bir formdan numara alan bir sunucuda.

## Parametreler

- `raw` — herhangi bir değer; metne çevrilir (`null` / `undefined` `""` olur).
- `country` — isteğe bağlı, artı işaretiyle **birlikte** ülke telefon kodu (`"+90"`, `"+44"`). Ulusal bir numaranın
  (ne `+` ne `00` ile başlayan) başındaki sıfırlar (şehir içi önek) atıldıktan sonra önüne eklenir.

## Dönüş değeri

En fazla bir baştaki `+` ile rakamlardan oluşan bir metin; `raw`'da hiç rakam yoksa `""`. Adımlar sırasıyla:

1. Rakam ya da `+` olmayan her karakter silinir; ilk karakter olmayan `+` atılır.
2. `+` ile başlayan numara olduğu gibi döner.
3. `00` (uluslararası önek) ile başlayan numara `+` ve geri kalanı olur.
4. Aksi hâlde `country` varsa baştaki sıfırlar atılır ve `country` öne eklenir; `country` yoksa rakamlar değişmeden
   döner (`+` olmadan).

Uzunluğu ya da ülke kodunun var olduğunu denetlemez; bunu yazarken PhoneInput'un maskesi yapar.

## Örnek

```ts
import { normalizePhone } from "march/ui";

normalizePhone("0 (532) 111-22-33", "+90");   // "+905321112233"
normalizePhone("0044 20 7946 0000");           // "+442079460000"
normalizePhone("+44 (0)20 7946 0000");         // "+4402079460000" (the "(0)" stays: see below)
normalizePhone("532 111 22 33");               // "5321112233" (no country: no "+")

// de-duplicate imported contacts by their phone number
const seen = new Set<string>();
const unique = rows.filter((r) => {
  const key = normalizePhone(r.phone, "+90");
  return key && !seen.has(key) && seen.add(key);
});
```

## Sık yapılan hatalar

- ISO ülke kodu vermek (`"TR"`): olduğu gibi öne eklenir (`"TR532…"`). Telefon kodunu `"+90"` ver; PhoneInput `"TR"`'yi
  kabul eder çünkü maskesi kodu bulur, bu işlev bulmaz.
- Telefon kodunu `+` olmadan vermek (`"90"`): sonuçta artı işareti olmaz.
- `"+44 (0)20…"`'nin `(0)`'ı kaybetmesini beklemek: yalnız ulusal numaraların baştaki sıfırları atılır.
- Doğrulama olarak kullanmak: `"+1"` `"+1"` olarak döner; uzunluğu kendin denetle (ya da PhoneInput'un maske durumunu
  kullan).
