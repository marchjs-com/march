`toDate(value)`, "bir zaman anı anlamına gelen herhangi bir şeyi" gerçek bir `Date`'e çevirir; çeviremezse `null` döner.
Yerleşik `date`, `time`, `datetime` ve `relative` pipe'ları bunu kullanır; yani kabul ettikleri girdi tam olarak budur.
Zaman damgalarını aynı biçimde ele almak için kendi kodunda ve pipe'larında kullan.

## Ne zaman kullanılır

- Bir değer API'den ya da veritabanından geliyor ve ISO metni, epoch saniyesi, epoch milisaniyesi, `Date` ya da
  Firestore tarzı zaman damgası nesnesi olabilir: önce normalleştir.
- Tarih biçimleyen özel bir pipe yazarken: `const d = toDate(v); if (!d) return "";`.
- Veriyi sen yönetiyorsan ve hep `Date` ise doğrudan kullan.

## Nasıl çalışır

Girdi şu sırayla denetlenir:

1. `null`, `undefined` ya da `""`: `null` döner.
2. `Date`: geçerliyse olduğu gibi, geçersiz tarihse `null` döner.
3. Sayı: **1e11'in altı epoch saniyesi**, üstü epoch milisaniyesidir. Yani `1700000000` Kasım 2023'tür ve
   `1700000000000` aynı andır. (1973'ten önceki milisaniyeler yanlış okunur; onlar için `Date` ver.)
4. `seconds` ya da `_seconds` alanlı nesne (Firestore zaman damgası, isteğe bağlı `nanoseconds` / `_nanoseconds`):
   `Date`'e çevrilir. Aksi hâlde `toDate()` yöntemi olan nesnede o çağrılır.
5. Geri kalan her şey ISO metinlerini anlayan `new Date(value)`'dan geçer; sonuç geçersizse `null`.

Fonksiyon sinyal okumaz ve dil bilmez; düz bir dönüşümdür. Geçerli bir `Date` verildiğinde aynı örneği döndürür
(kopyalamaz).

## Parametreler

- `v` (`unknown`): yukarıdaki biçimlerden biri.

## Dönüş değeri

`Date | null`: geçerli bir `Date`, boş, çözülemeyen ya da geçersiz girdi için `null`.

## Örnek

```tsx
import { toDate, pipe, locale } from "march";

toDate("2026-11-30T10:00:00Z");       // Date
toDate(1796032800);                    // seconds, same moment as 1796032800000
toDate({ seconds: 1796032800 });       // Firestore-style
toDate("not a date");                  // null

// a custom pipe: "Mon" style short weekday, or nothing for bad input
pipe("weekday", (v: unknown) => {
  const d = toDate(v);
  return d ? new Intl.DateTimeFormat(locale(), { weekday: "short" }).format(d) : "";
});
```

## Sık yapılan hatalar

- `null`'ı unutmak: kötü girdide `toDate(x).getTime()` hata fırlatır. Önce kontrol et.
- 1973'ten önceki küçük milisaniye değerlerini sayı olarak vermek: saniye diye okunur.
- `"30/11/2026"` gibi metnin çözülmesini beklemek: ISO değildir, `new Date` `null` ya da yanlış tarih verebilir. Kendin ayrıştır.
