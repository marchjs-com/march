`openDb(name, options)` bir tarayıcı veritabanını açar (ya da oluşturur) ve üzerinde küçük, söz tabanlı bir API sunar:
kayıt depoları, anahtar ya da indekse göre sorgular, depolar arası işlemler (transaction) ve bir bileşenin sinyal gibi
okuduğu, her değişiklikte (diğer sekmelerdekiler dahil) güncellenen **canlı sorgular**. Tarayıcının yerleşik veritabanı
IndexedDB'yi sarar; veri yenilemeden sağ çıkar ve `localStorage`'dan çok daha fazlasını tutabilir. IndexedDB yoksa
(testler, bazı gizli pencereler) aynı API bellek üzerinde çalışır.

## Ne zaman kullanılır

- Kişinin oluşturup sonra çevrimdışı bile bulmayı beklediği kayıt listeleri (notlar, görevler, taslaklar, sunucu
  verisinin yerel önbelleği): **openDb**.
- Birkaç ayar ya da küçük bir tercih nesnesi: store modülünün `persist`'i (localStorage) daha basittir.
- Sunucuda duran ve sayfa başına çekilen veri: yerel veritabanı değil, bir veri çekme yardımcısı.
- Dosyalar ve ikili bloblar: IndexedDB tutabilir ama boyut sınırlarına bakın; büyükse veritabanında üst veriyi, blobları
  bir dosya deposunda tutun.

## Nasıl çalışır

`openDb` hemen bir `Db` döndürür; her çağrı veritabanının açılmasını bekler, yani açılışı `await` etmezsiniz. Veriyi
`options` ile tanımlarsınız:

```ts
{ version: 1, stores: { notes: { key: "id", autoIncrement: true, indexes: { byTag: { path: "tags", multi: true }, byDate: "updated" } } } }
```

- `version`: tam sayı. **`stores` her değiştiğinde (yeni depo, yeni indeks) artırın**; tarayıcı o zaman yükseltmeyi
  çalıştırır. Depolar ve indeksler yalnızca eklenir; kaldırılmaz ya da değiştirilmez.
- `stores`: her deponun `key`'i (kaydın bir alanı, alan dizisi ya da yok: o zaman `put`'ta anahtar verirsiniz),
  `autoIncrement`'i (sizin için üretilen sayılar) ve `indexes`'i vardır. İndeks bir alan yolu (`"updated"`,
  `"user.name"`) ya da `{ path, unique?, multi? }`'dir; `multi` bir dizi alanının her öğesini indeksler; yani `byTag` bir
  notu etiketlerinden herhangi biriyle bulur.
- `upgrade({ db, tx, from, to })`: veri geçişleri için sürüm değişiminin içinde çalışır.
- `memory: true`: veriyi yalnız bellekte tutar.

Veritabanı açılamazsa (IndexedDB yok, bir hata ya da önceki sürümü açık tutan eski bir sekme) sessizce belleğe düşer; hangisini aldığınızı
`await db.persistent()` söyler.

`db.store<T>(name)` şu metotlara sahip bir `Store<T>` döndürür:

- Yazma: `put(value, key?)` (ekle ya da değiştir, anahtarı döndürür), `add` (yalnız anahtar yeniyse, yoksa reddeder),
  `putMany(values)`, `update(key, fn)` (tek işlemde oku, değiştir, yaz; silmek için `fn`'den `undefined` döndürün),
  `delete(keyOrQuery)` (kaç kayıt silindiğini döndürür), `clear()`.
- Okuma: `get(key)`, `getMany(keys)`, `find(query?)`, `first(query?)`, `count(query?)`, `keys(query?)`.
- Canlı: `live(query?)` ve `liveOne(key)` bir erişimci (`notes()`) döndürür; `loading()`, `error()` ve `refresh()` ile.
  Önce yüklerler, sonra depo değiştikçe (bu sekme ya da başkası) yeniden yüklerler. Bir bileşenin içinde oluşturulurlarsa
  onunla birlikte durur.
- `on(fn)`: her değişiklikten sonra `{ store, type: "put" | "delete" | "clear", keys }` ile çağrılır; abonelik iptali
  döndürür.

Bir **sorgu** bir nesnedir: `index` (indeks adı; varsayılan deponun anahtarı), `eq`, `gt`, `gte`, `lt`, `lte`, `prefix`
(onunla başlayan metin anahtarlar), `order` (`"asc"` ya da `"desc"`), `limit`, `offset` ve anahtarların ifade
edemeyeceği şeyler için `filter(record)` (anahtar aralığından sonra, `offset` ve `limit`'ten önce uygulanır).

`db.tx(["a", "b"], async (t) => { … })` yazmaları depolar arasında gruplar: bunlar toplanır ve fonksiyonunuz bitince
birlikte yazılır; ya hepsi iner ya hiçbiri (fonksiyon hata fırlatırsa hiçbiri yazılmaz; bellekteki veritabanı da yarıda
başarısız olan çoklu yazmayı aynı şekilde geri alır). İçeride `t.a.get / put / delete / find` kullanılabilir ve bir okuma
işlemin kendi önceki yazmalarını görür. `t.a.put(value)` anahtarı döndürür, `autoIncrement` depoda da: sıradaki sayı hemen
alınır ve `add` ile yazılır; yani başka bir sekmenin bu arada o sayıyla sakladığı kayıt ezilmez, işlem başarısız olur.
İşlemden sonraki `on` olayları, yapılan yazmaların anahtarlarını doğru adlandırır.

`db.close()` bağlantıyı kapatır; `db.destroy()` veritabanını ve verisini siler. Diğer sekmeler her değişiklikten
`march-db:<name>` adlı bir `BroadcastChannel` ile haberdar edilir; canlı sorgular sekmeler arasında güncel kalır.

## Örnek

```tsx
import { openDb } from "march/db";
import { For } from "march";

interface Note { id?: number; title: string; tags: string[]; updated: number }

const db = openDb("notes-app", {
  version: 1,
  stores: { notes: { key: "id", autoIncrement: true, indexes: { byTag: { path: "tags", multi: true }, byDate: "updated" } } },
});
const notes = db.store<Note>("notes");

function Notes() {
  // Reads like a signal: newest ten notes, refreshed after every change in any tab
  const recent = notes.live({ index: "byDate", order: "desc", limit: 10 });
  const add = () => notes.put({ title: "Yeni not", tags: ["iş"], updated: Date.now() });

  return (
    <section>
      <button on:click={add}>Not ekle</button>
      <p>{recent.loading() ? "Yükleniyor…" : `${recent().length} not`}</p>
      <For each={recent()}>{(n) => <li>{n().title}</li>}</For>
    </section>
  );
}
```

## Sık yapılan hatalar

- `stores`'u `version`'ı artırmadan değiştirmek: tarayıcı yükseltmeyi çalıştırmaz, yeni depo ya da indeks eksik kalır.
- `db.store("typo")` çağırmak: ad `stores` içinde olmadığı için hata fırlatır.
- `tx` yazmalarının fonksiyon bitmeden veritabanına ulaşmasını beklemek: fonksiyon bitince birlikte saklanırlar (fonksiyonun
  içindeki okumalar onları görür, ama diğer kod ve diğer sekmeler o zamana kadar görmez).
- Yeni bir sekme yükseltirken eski sürümlü eski bir sekmede aynı veritabanını açık tutmak: eski sekme bağlantısını
  kapatır ve yenilemeden sonra yeniden çalışır.
- Kayıtlara fonksiyon ya da DOM düğümü koymak: IndexedDB yalnızca yapısal olarak klonlanabilir veri saklar.
