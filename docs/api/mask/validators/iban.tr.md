`iban(value)` uluslararası banka hesap numarasını denetler: doğru biçim, ülkesine uygun uzunluk ve çoğu yazım hatasını görünür
kılan mod-97 kontrol haneleri. `true` ya da `false` döndürür.

## Ne zaman kullanılır

- IBAN'ı kendi kodunda denetlemek (ödeme formu, içe aktarma): **iban**.
- Yazarken biçimleyip denetleyen alan: `march/mask/presets`'teki `iban()` maskesi; bu işlevi çağırır.
- Yalnızca ülkenin uzunluğu lazım: **ibanLength**.

## Parametreler ve dönüş değeri

`value` metne çevrilir, boşluklar atılır ve harfler büyütülür; `"tr33 0006 1005 1978 6457 8413 26"` geçerlidir. Metin iki
harf, iki rakam ve 8–30 harf ya da rakam değilse `false`'tur. Ülke kayıt listesindeyse uzunluk ona eşit olmalıdır (`TR` =
26, `DE` = 22, `GB` = 22); listede olmayan ülke uzunluk kuralını atlar. Son olarak ilk dört karakter sona taşınır, harfler
sayıya dönüşür (A = 10 … Z = 35) ve bütün sayının mod 97 kalanı 1 olmalıdır.

`true` sayının düzgün biçimli olduğunu gösterir. Hesabın var olduğunu, açık olduğunu ya da yanındaki isme ait olduğunu
kanıtlamaz. Banka adı ve şube de denetlenmez.

## Örnek

```ts
import { iban } from "march/mask/validators";

iban("TR33 0006 1005 1978 6457 8413 26"); // true
iban("GB82 WEST 1234 5698 7654 32");      // true
iban("TR33 0006 1005 1978 6457 8413 27"); // false: wrong check digits
iban("TR33 0006 1005");                   // false: wrong length for TR
```

## Sık yapılan hatalar

- Ülke kodu eksik değeri vermek (maskeli alanın `country: "TR"` seçeneğinde `TR` çıkarılır): geri ekle.
- `true`'yu çalışan hesabın kanıtı saymak; doğrulamak için küçük bir ödeme gönder ya da ödeme sağlayıcını kullan.
