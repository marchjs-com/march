`vkn(value)` Türkiye vergi kimlik numarasını (VKN) denetler: son hanesi ilk dokuz haneden hesaplanan kontrol hanesi olan on
rakam. `true` ya da `false` döndürür.

## Ne zaman kullanılır

- Şirket vergi numarasını kendi kodunda denetlemek (fatura formu, sunucu yolu, içe aktarma): **vkn**.
- Yazmayı on rakamla sınırlayıp ileti gösteren alan: `march/mask/presets`'teki `vknNo()` maskesi.
- Kişinin kimlik numarası (on bir hane): **tcKimlik**.

## Parametreler ve dönüş değeri

`value` metne çevrilir; boşluk, nokta, tire ve eğik çizgi atılır. Sonra tam on rakam olmalıdır. İlk dokuz rakamın her biri için
(`i` konumu 0–8) `rakam + 9 − i` alınır, mod 10 yapılır, `2^(9 − i)` ile çarpılır, mod 9 alınır (sıfır olmayan başlangıçtan
0 çıkarsa 9 sayılır) ve dokuz sonuç toplanır. Son rakam `(10 − toplam mod 10) mod 10`'a eşit olmalıdır.

`true` numaranın düzgün biçimli olduğunu ve yazım hatasının büyük olasılıkla yakalanacağını gösterir. Şirketin var olduğunu ya
da yanındaki adın doğru olduğunu göstermez.

## Örnek

```ts
import { vkn } from "march/mask/validators";

vkn("1000000018");   // true: a well-formed number
vkn("1000000019");   // false: wrong check digit
vkn("100 000 0018"); // true: separators are ignored
vkn("123");          // false: not ten digits
```

## Sık yapılan hatalar

- 11 haneli kimlik numarası vermek; `tcKimlik` kullan.
- `true`'yu kayıtlı şirket kanıtı saymak.
