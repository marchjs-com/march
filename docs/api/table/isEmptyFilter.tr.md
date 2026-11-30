`isEmptyFilter(value)` "bu süzgeç değeri hiç süzgeç yok mu demek?" sorusunu yanıtlar. Temizlenmiş bir süzgeç kutusu `""`,
`null`, işaretli seçenek içermeyen bir liste ya da iki ucu da boş bir aralık tutabilir; hepsi kişinin süzmediği anlamına
gelir. Tablo bunu hangi süzgeçlerin etkin olduğuna karar vermek, çipleri göstermek, URL'yi kurmak ve sunucuya yalnızca
gerçek süzgeçleri göndermek için kullanır. `table.filters()`'ı kendiniz okuyor ya da kendi süzgeç arayüzünüzü kuruyorsanız siz
de kullanırsınız.

## Ne zaman kullanılır

- Bir süzgeç değerini uygulayıp uygulamamaya ya da onun için "temizle" düğmesi gösterip göstermemeye karar vermek:
  **isEmptyFilter**.
- Kullanımdaki süzgeçleri listelemek: `table.activeFilters()` boş olanları zaten atlar.
- Bir satırı süzgeçle sınamak: `matchFilter()`; önce bunu çağırıp boş değerleri atlayın.

## Parametreler

- `value` - tablonun sakladığı biçimde bir süzgeç değeri: metin (metin süzgeci), boolean (bool süzgeci), dizi (select) ya da
  nesne (`{ min, max }`, `{ from, to }`).

## Dönüş değeri

Değer "süzgeç yok" demekse `true`:

- `null`, `undefined` ya da `""`;
- boş dizi;
- tüm değerleri `null`, `undefined` ya da `""` olan nesne.

Geri kalan her şey, `0`, `false` ve seçim dizisi dahil, `false` döner. `false` gerçek bir süzgeçtir: "No" olarak ayarlanmış
bir bool süzgeci boş sayılmamalıdır.

## Örnek

```ts
import { isEmptyFilter } from "march/table";

isEmptyFilter("");                         // true
isEmptyFilter(null);                       // true
isEmptyFilter([]);                         // true
isEmptyFilter({ min: "", max: null });     // true
isEmptyFilter({ min: 10, max: null });     // false (a lower bound is a filter)
isEmptyFilter(false);                      // false (bool filter "No")
isEmptyFilter(0);                          // false

// keep only the filters worth sending to a server
const active = Object.fromEntries(Object.entries(table.filters()).filter(([, v]) => !isEmptyFilter(v)));
```

## Sık yapılan hatalar

- Boşluğu `!value` ile sınamak: `false` ve `0`'ı boş sayar ve geçerli süzgeçleri düşürür.
- Boş değerle `matchFilter` çağırmak: sınırsız aralık yine de değeri olmayan satırları reddeder, metin süzgeci ise her şeyi
  eşleştirir. Önce boşluğu denetleyin.
