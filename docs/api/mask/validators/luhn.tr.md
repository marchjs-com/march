`luhn(value)` Luhn (mod 10) denetimini yapar; ödeme kartı numaralarının ve başka birkaç kimliğin arkasındaki sağlama
toplamıdır. Yanlış basılmış bir rakamı ya da yer değiştirmiş iki komşu rakamı yakalar; `true` ya da `false` döndürür.

## Ne zaman kullanılır

- Kendi kodunda kart numarasını ya da Luhn korumalı herhangi bir kimliği (bazı telefon IMEI numaraları, birçok ulusal hesap
  numarası) denetlemek: **luhn**.
- Rakamları gruplayan ve markayı gösteren kart alanı: `march/mask/presets`'teki `cardNumber()` maskesi; bunu kullanır.

## Parametreler ve dönüş değeri

`value` metne çevrilir; boşluk, nokta, tire ve eğik çizgi atılır; `"4242 4242 4242 4242"` ve `"4242-4242-4242-4242"` ikisi de
çalışır. Geriye en az iki rakam kalmıyorsa sonuç `false`'tur. Sağdan itibaren her ikinci rakam ikiyle çarpılır (9'dan büyük
sonuçtan 9 çıkarılır), rakamlar toplanır ve toplam 10'un katı olmalıdır.

Luhn yazım hatası bulucudur, güvenlik denetimi değil: geçen numara hiçbir karta ait olmayabilir ve geçen numarayı herkes
üretebilir. İşlev uzunluğa ya da markaya bakmaz; `"00"` geçer. Kartlar için marka başına uzunluğu da sınırlayan
`cardNumber()` kullan.

## Örnek

```ts
import { luhn } from "march/mask/validators";

luhn("4242 4242 4242 4242"); // true: a well-known test card number
luhn("4242 4242 4242 4241"); // false: one digit changed
luhn("abcd");                // false: not digits

// a custom id with a Luhn check digit
const ok = luhn(orderCode.replace(/[A-Z]/g, ""));
```

## Sık yapılan hatalar

- `true`'yu "kart geçerli ve parası var" saymak; bunu yalnızca sağlayıcı söyleyebilir.
- Kart numarasını yalnızca istemcide denetlemek: sunucuda da denetle.
