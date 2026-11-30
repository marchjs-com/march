`unwrap(node)`, bir store düğümünün **altındaki** düz nesneyi ya da diziyi döndürür: proxy yok, izleme yok, değişiklik
olayı yok. Ondan okumak abone etmez, ona yazmak veriyi kimseye haber vermeden değiştirir.

## Ne zaman kullanılır

- Gerçek bir nesne görmesi gereken koda veri verirken: `structuredClone`, `postMessage`, çok büyük ağacın
  `JSON.stringify`'ı, `Object.is` kimlik karşılaştırmaları, proxy'den hoşlanmayan üçüncü taraf kitaplık.
- Sıcak bir döngüde büyük bir yapıyı, özellik başına izleme maliyetini ödemeden ve abonelik istemeden okurken.
- Saklanacak derin kopya (geçmiş, dışa aktarma) için: `snapshot(node)` dondurulmuş kopya verir ve çoğunlukla daha
  güvenlidir.
- Değişikliğe tepki vermesi gereken her şey için store üzerinden oku.

## Nasıl çalışır

Her store düğümü, düz bir nesnenin üzerindeki bir `Proxy`'dir. `unwrap`, proxy'den sardığı hedefi ister ve aynı nesneyi
döndürür (kopya değil). Store düğümü olmayan değer (sayı, normal nesne, `null`) olduğu gibi döner. Dönen düz nesnenin
içindeki iç içe nesneler de düzdür. Veri store ile ortak kalır: `unwrap`'in verdiğini değiştirirsen store'un değerleri
değişir, ama hiçbir bağlama güncellenmez ve hiçbir dinleyici çalışmaz; başka bir şey o alanlara dokunana kadar ekran
veriyle uyumsuz kalabilir.

## Parametreler

- `s` (`T`): bir store, store'un iç düğümü ya da herhangi bir değer.

## Dönüş değeri

`T`: store düğümü için alttaki düz nesne / dizi, değilse argümanın kendisi.

## Örnek

```tsx
import { store, unwrap } from "march";

const doc = store({ title: "Plan", blocks: [{ text: "Intro" }] });

// a structured clone cannot clone a Proxy; give it the plain object
const copy = structuredClone(unwrap(doc));
copy.blocks.push({ text: "Added to the copy only" });   // the store is untouched

// identity check against the plain data
unwrap(doc.blocks) === unwrap(doc).blocks;   // true
```

## Sık yapılan hatalar

- Sonucu değiştirip arayüzün güncellenmesini beklemek: store üzerinden yaz.
- Bağlama içinde `unwrap` ile okuyup neden güncellenmediğini merak etmek: abone etmez.
- Uzun ömürlü kopya için kullanmak: *aynı* nesnedir, klon değil; `snapshot` ya da `structuredClone` kullan.
