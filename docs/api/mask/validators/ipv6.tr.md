`ipv6(value)` bir metnin `2001:db8::1` gibi geçerli bir IPv6 adresi olup olmadığını söyler; kısa `::` biçimini ve
`::ffff:192.168.0.1` gibi IPv4 kuyruğunu da kapsar. `true` ya da `false` döndürür.

## Ne zaman kullanılır

- v6 adresi kendi kodunda denetlemek: **ipv6**.
- Yazmayı doğru karakterlerle sınırlayan alan: `march/mask/presets`'teki `ipv6()` maskesi; bu işlevi kullanır.
- v4 adres: **ipv4**.

## Parametreler ve dönüş değeri

`value` metne çevrilir ve kırpılır. Yalnızca onaltılı rakamlar, iki nokta ve nokta kabul edilir; `::` en çok bir kez
geçebilir. Metin iki noktalardan gruplara bölünür: her grup bir ila dört onaltılı rakamdır (büyük ya da küçük harf). Noktalı son
parça geçerli bir v4 adres olmalı ve iki grup sayılır. `::` yoksa adres tam sekiz grup ister; `::` varsa sekizden az
grup ister, çünkü çift iki nokta eksik sıfırların yerini tutar (`::` ve `::1` geçerlidir).

İşlev bölge (`%eth0`) ya da önek uzunluğunu (`/64`) denetlemez: ikisi `false` verir. Adresi kısaltmaz ya da normalleştirmez
de; `2001:0db8::1` ile `2001:db8::1` ikisi de geçerli ve farklı metinlerdir.

## Örnek

```ts
import { ipv6 } from "march/mask/validators";

ipv6("2001:db8::1");            // true
ipv6("::1");                    // true: the loopback address
ipv6("::ffff:192.168.0.1");     // true: v4 inside v6
ipv6("1::2::3");                // false: two "::"
ipv6("2001:db8:0:0:0:0:0:0:1"); // false: nine groups
```

## Sık yapılan hatalar

- Bölge kimliği ya da önek vermek (`fe80::1%eth0`, `2001:db8::/32`); önce onları ayır.
- Adresleri metin olarak karşılaştırmak; iki yazım aynı adresi gösterebilir.
