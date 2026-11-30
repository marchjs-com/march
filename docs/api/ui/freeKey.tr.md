`freeKey(obj, base)` henüz kullanılmayan bir nesne anahtarı bulur: boşsa `base`, değilse `base2`, `base3` ve böyle sürer.
"Alan ekle" ve "çoğalt" işlemlerinin arkasındaki küçük yardımcıdır: `TreeEditor`, yeni satıra `key`, `key2`, … adını
vermek ve `server` kopyasının `server_copy` olmasını hiçbir şeyin üzerine yazmadan sağlamak için bunu çağırır.

## Ne zaman kullanılır

- Bir nesneye girdi ekliyorsun ve ad henüz kullanıcı tarafından seçilmedi.
- Bir girdiyi çoğaltıyorsun ve benzersiz ad gerekiyor: `freeKey(parent, "item_copy")`.
- `insertAfter` (yeni girdinin anahtarını alır) ve `updateAt` ile birlikte.

## Parametreler

- `obj` — anahtarları yeniden kullanılmaması gereken nesne (değiştirilmez).
- `base` — tercih edilen ad, varsayılan `"key"`.

## Dönüş değeri

Bir dize: `obj`'de böyle bir anahtar yoksa `base`, varsa boş olan ilk `base2`, `base3`, … (sayım 2'den başlar).

## Örnek

```ts
import { freeKey } from "march/ui";

const fields = { key: 1, key2: 2, name: "x" };

freeKey(fields);              // "key3"
freeKey(fields, "name");      // "name2"
freeKey(fields, "title");     // "title"
freeKey({}, "item_copy");     // "item_copy"
```

## Sık yapılan hatalar

- Dizi öğeleri için kullanmak: dizilerin adı değil indeksi vardır.
- Sonucu rezerve sanmak: çağrı anında boştur. Aynı eski nesneden art arda iki girdi ekliyorsan, güncellenmiş nesne
  üzerinde yeniden çağır.
- Nesnenin yerleşik üyelerinin adlarının boş olduğunu varsaymak: denetim `in` ile yapılır; `"constructor"` ya da
  `"toString"` gibi bir `base` dolu sayılır ve `constructor2` alırsın.
