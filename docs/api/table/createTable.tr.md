`createTable(options)` hiçbir şey çizmeden bir veri tablosunun durumunu kurar: satırlar, sıralama, süzgeçler, arama metni,
geçerli sayfa, seçim, açılmış satırlar, düzenlenen hücre, sütun düzeni, kayıtlı görünümler ve bunları değiştiren
fonksiyonlar. `<Table>` bunu içeriden kullanır; siz de tabloyu kendi yolunuzla çizmek, bir tablonun durumunu birkaç
bileşen arasında paylaşmak (araç çubuğu bir yerde, alt çubuk başka yerde) ya da tablo davranışını DOM olmadan test
etmek için kullanabilirsiniz.

## Ne zaman kullanılır

- Ekranda sıradan bir tablo: aynı seçenekleri doğrudan `<Table>`'a verin; `createTable`'ı o sizin yerinize çağırır.
- Tabloyu başka yerden okumanız ya da yönetmeniz gerekiyorsa (tablonun dışında bir "Süzgeçleri temizle" düğmesi, başlıkta
  seçili sayısı rozeti, özel yerleşim): durumu **createTable** ile kurun, saklayın ve `<Table table={state}>` olarak verin.
- Yalnızca mantık gerekiyorsa, örneğin bir düğmeden süzülmüş satırları dışa aktarmak: `state.toCSV()`.
- Düz bir diziyi bir kez sıralamak: tüm tablo durumuna gerek yok, `sortRows` kullanın.

## Nasıl çalışır

Değişen her değer bir sinyal ya da erişimcidir; bu yüzden durumdan bir etki ya da JSX içinde okuduğunuz her şey kendiliğinden
güncellenir. Tek seçenekle seçilen iki kip vardır:

- **İstemci kipi** (`rows`): tüm satırlar bellektedir. Durum onları tarayıcıda süzer (arama + sütun süzgeçleri), sıralar
  ve sayfalar. `rows` dizi, sinyal ya da fonksiyon olabilir.
- **Sunucu kipi** (`source`): `async (params, { signal }) => page` yazarsınız. Durum geçerli sayfa, sayfa boyu, sıralama,
  süzgeçler ve aramayı `params` olarak gönderir (`paramNames` ile yeniden adlandırılmış), yanıtı bu parametrelerden oluşan
  bir anahtarla önbelleğe alır, sonraki sayfa yüklenirken eski satırları tutar (`refreshing()`), artık istenmeyen isteği
  `signal` ile iptal eder ve `retry` kadar yeniden dener. Yanıt `{ items, total?, nextCursor? }` ya da düz bir dizidir.

Sıralama, süzgeç, arama ya da sayfa boyu değişince tablo 1. sayfaya döner. `status()` şunlardan biridir: `"error"`,
`"loading"` (yükleniyor ve gösterilecek bir şey yok), `"rows"` ya da `"empty"`.

### Seçenekler

- Veri: `rows`, `source`, `exportAll(params)` (sunucu kipi: dışa aktarım için eşleşen tüm satırları yükler; varsayılan
  yalnız geçerli sayfayı aktarır).
- Sütunlar: `columns` (anahtarlar, sütun nesneleri ya da `schema.columns()` sonucu) ya da sütunları veren ve satır içi
  düzenlemeleri doğrulayan `schema`. Bkz. `column()`.
- `rowKey` — alan adı ya da `(row) => id`, varsayılan `"id"`. Seçim, açma ve düzenleme satırları bu kimlikle izler.
- Sayfalama: `pageSize` (varsayılan 25), `paging` (`true`; tek uzun liste için `false`; sayfa numarası yerine
  `nextCursor` veren sunucular için `"cursor"`), `paramNames`, `virtual` (`true` ya da `virtualThreshold` üstünde, varsayılan
  2000 satır, `"auto"`; yalnız istemci kipi).
- Başlangıç görünümü: `sort` (`[{ key, dir }]`), `filters` (`{ key: value }`), `search`.
- Kalıcılık: `storageKey` görünümleri ve sütun düzenini localStorage'a kaydeder; `urlKey` sıralama, arama, süzgeçler, sayfa
  boyu ve sayfayı URL sorgusunda tutar (`urlDelay` ms bekleme, varsayılan 250). `queryKey` önbellek anahtarı ve tablonun
  `id`'sidir.
- `onEdit(row, key, value)` satır içi düzenlemeyi kaydeder; hata fırlatırsa düzenleyici hata iletisiyle açık kalır.
- `loading`, `error` (istemci kipi durumları), `retry`, `refetchOnFocus` (sunucu kipi), `filename` (dışa aktarma dosya adı).

### Geri aldıklarınız

Kodda olduğu gibi gruplu: sütunlar (`allColumns`, `visibleColumns`, `setHidden`, `moveColumn`, `setWidth`, `pin`,
`resetColumns`…), veri (`rows` = geçerli sayfa, `filteredRows()`, `allRows`, `total`, `loading()`, `error()`, `refetch()`,
`params`, `status`), sıralama (`sort`, `setSort`, `toggleSort`), süzgeçler (`filters`, `setFilter`, `clearFilter(s)`, `search`,
`setSearch`, `activeFilters`, `filterOptions`), sayfalama (`page`, `size`, `pageCount`, `next`, `prev`, `setPage`, `setSize`),
seçim (`selected`, `toggle`, `selectPage`, `selectAllMatching`, `runBulk`…), açma/kapama, satır içi düzenleme (`startEdit`,
`setDraft`, `commitEdit`, `cancelEdit`), görünümler (`saveView`, `applyView`, `snapshot`) ve dışa aktarma (`toCSV`, `toJSON`,
`exportCSV`, `exportJSON`).

## Örnek

```tsx
import { createTable, Table } from "march/table";
import { Button } from "march/ui";

type Person = { id: number; name: string; age: number; city: string };

const people = createTable<Person>({
  source: async ({ page, size, sort, search }, { signal }) => {
    // the table passes AbortSignal so a superseded request is cancelled
    const res = await fetch(`/api/people?page=${page}&size=${size}&q=${search}&sort=${sort.map((s) => s.key).join()}`, { signal });
    return res.json(); // { items: Person[], total: number }
  },
  columns: ["name", { key: "age", filter: "range" }, { key: "city", filter: "select" }],
  sort: [{ key: "name", dir: "asc" }],
  urlKey: "people",
});

export default () => (
  <section>
    <Button on:click={() => people.clearFilters()}>Clear filters</Button>
    <p>{people.total() ?? "?"} people, page {people.page()}</p>
    <Table table={people} label="People" />
  </section>
);
```

## Sık yapılan hatalar

- Hem `rows` hem `source` vermek: `source` kazanır, `rows` yok sayılır.
- Sunucu kipinde `total` döndürmemek: tablo sayfa sayısını bilemez; sayfa düğmeleri yalnız Önceki / Sonraki olur.
- Durumu sürekli yeniden çalışan bir şeyin içinde kurmak (reaktif fonksiyon, `<For>` öğesi): sinyal ve etkilere sahiptir;
  bileşen gövdesinde (March'ta bir kez çalışır) ya da modül düzeyinde bir kez kurun.
- `rows()`'un tüm satırları verdiğini sanmak: o geçerli sayfadır. Süzgeçleri geçen tüm satırlar için `filteredRows()`,
  süzülmemiş veri için `allRows()` kullanın.
- `rowKey`'in kendiliğinden benzersiz olacağını varsaymak: yinelenen kimlikler seçimi ve anahtarlı çizimi karıştırır.
