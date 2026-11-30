`normalizePhone(raw, country?)`, bir telefon numarasını kişinin yazdığı ya da yapıştırdığı hâliyle —
`"0 (532) 111-22-33"`, `"0044 20 7946 0000"`, `"+90 532 111 22 33"` — `+` ve rakamlardan oluşan tek bir standart metne
(`"+905321112233"`) çevirir. `PhoneInput`'un sakladığı biçimi düz bir işlev olarak üretir; kuralı bileşenin dışında da
uygulayabilmen için dışa aktarılır: kişileri CSV'den içe aktarırken, iki numarayı karşılaştırmadan önce ya da eski
bir formdan numara alan bir sunucuda.

## Parametreler

- `raw` — herhangi bir değer; metne çevrilir (`null` / `undefined` `""` olur).
- `country` — isteğe bağlı: telefon kodu (`"+90"`, `"90"`) ya da ISO ülke kodu (`"TR"`, `"GB"`). Telefon kodu, ulusal
  bir numaranın (ne `+` ne `00` ile başlayan) başındaki sıfırlar (şehir içi önek) atıldıktan sonra önüne eklenir. ISO
  kodu telefon biçimlerinde aranır (`march/mask`'taki `dialCode`); biçimler yüklenmiş olmalıdır (`loadPhoneFormats`,
  PhoneInput bunu yapar); bilinmeyen bir ülkede ya da yüklenmeden önce rakamlar değişmeden döner.

## Dönüş değeri

En fazla bir baştaki `+` ile rakamlardan oluşan bir metin; `raw`'da hiç rakam yoksa `""`. Adımlar sırasıyla:

1. Rakam ya da `+` olmayan her karakter silinir; ilk karakter olmayan `+` atılır.
2. `+` ile başlayan numara olduğu gibi döner.
3. `00` (uluslararası önek) ile başlayan numara `+` ve geri kalanı olur.
4. Aksi hâlde bilinen bir `country` varsa baştaki sıfırlar atılır ve telefon kodu öne eklenir; `country` yoksa (ya da
   bilinmiyorsa) rakamlar değişmeden döner (`+` olmadan).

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

- Telefon biçimleri yüklenmeden ISO ülke kodu vermek (`"TR"`): kod henüz aranamaz, rakamlar telefon kodu olmadan
  döner. Önce `loadPhoneFormats()` çağır ya da `"+90"` ver.
- `"+44 (0)20…"`'nin `(0)`'ı kaybetmesini beklemek: yalnız ulusal numaraların baştaki sıfırları atılır.
- Doğrulama olarak kullanmak: `"+1"` `"+1"` olarak döner; uzunluğu kendin denetle (ya da PhoneInput'un maske durumunu
  kullan).
