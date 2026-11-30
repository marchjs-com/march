`tcKimlik(value)` T.C. kimlik numarasını biçimi ve iki kontrol haneleriyle denetler; `true` ya da `false` döndürür. Gerçek
her numara kuralı sağlar; bu yüzden yazım hatası büyük olasılıkla takılır.

## Ne zaman kullanılır

- Kimlik numarasını kendi kodunda denetlemek (form gönderimi, sunucu yolu, toplu içe aktarma): **tcKimlik**.
- Yazmayı on bir rakamla sınırlayıp ileti gösteren alan: `march/mask/presets`'teki `tcKimlikNo()` maskesi.
- Şirket vergi numarası: **vkn**.

## Parametreler ve dönüş değeri

`value` metne çevrilir; boşluk, nokta, tire ve eğik çizgi atılır. Sonrasında on bir rakam olmalı ve ilki 0 olmamalıdır. 10.
rakam, tek sıradaki rakamların (1., 3., 5., 7., 9.) toplamının 7 katı eksi çift sıradakilerin (2., 4., 6., 8.) toplamı,
mod 10 (pozitif tutulur) olmalıdır. 11. rakam ilk on rakamın toplamının mod 10'una eşit olmalıdır. Biri bile tutmazsa sonuç
`false`'tur.

`true` yalnızca numaranın düzgün biçimli olduğunu söyler. Verilmiş olduğunu, kişinin hayatta olduğunu ya da yazanın numaranın
sahibi olduğunu söylemez; bunun için resmi kimlik doğrulama hizmeti (KPS) gerekir. Numarayı kişisel veri say ve günlüğe
yazmaktan kaçın.

## Örnek

```ts
import { tcKimlik } from "march/mask/validators";

tcKimlik("10000000146"); // true: a well-formed number
tcKimlik("10000000147"); // false: wrong last digit
tcKimlik("01234567890"); // false: starts with 0
tcKimlik("1234");        // false: too short
```

## Sık yapılan hatalar

- `true`'yu kimlik kanıtı saymak.
- Yabancı uyrukluların farklı biçimli numarasını vermek; o başka bir kimliktir.
