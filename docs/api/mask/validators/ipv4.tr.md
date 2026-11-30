`ipv4(value)` bir metnin `192.168.1.10` gibi geçerli bir IPv4 adresi olup olmadığını söyler: noktalarla ayrılmış, 0 ile 255
arası dört sayı. `true` ya da `false` döndürür.

## Ne zaman kullanılır

- Adresi kendi kodunda denetlemek (ayar formu, izin listesi içe aktarma, sunucu yolu): **ipv4**.
- Yazarken düzelten alan: `march/mask/presets`'teki `ipv4()` maskesi; bu işlevi kullanır.
- v6 adres: **ipv6**.

## Parametreler ve dönüş değeri

`value` metne çevrilir ve kırpılır. Yalnızca tam dört parça varsa, her biri bir ila üç rakamlıysa ve 255'ten büyük değilse
`true` döner. Baştaki sıfırlı parça reddedilir (`"192.168.01.1"`), çünkü bazı yazılımlar böyle sayıları sekizlik okur ve başka
adres kastedilmiş olur; tek `"0"` geçerlidir. İçeride boşluk, port (`:80`), önek uzunluğu (`/24`), dörtten az ya da çok parça,
harf ve negatif sayı `false` verir.

İşlev adresin özel, ayrılmış ya da ulaşılabilir olup olmadığını söylemez: `0.0.0.0` ve `255.255.255.255` burada geçerlidir.

## Örnek

```ts
import { ipv4 } from "march/mask/validators";

ipv4("192.168.1.10");  // true
ipv4("0.0.0.0");       // true
ipv4("256.1.1.1");     // false: above 255
ipv4("192.168.01.1");  // false: leading zero
ipv4("10.0.0.1:8080"); // false: a port is not part of an address
```

## Sık yapılan hatalar

- CIDR bloğu (`10.0.0.0/24`) vermek: `/24`'ü ayır ve iki parçayı ayrı denetle.
- `"127.1"` gibi kısa biçimlerin geçmesini beklemek; reddedilir.
