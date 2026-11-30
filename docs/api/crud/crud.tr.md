`crud(source, options)`, tek tür kayıt için eksiksiz bir yönetim ekranı kurar: aranabilir, sıralanabilir, sayfalı bir
tablo, "Yeni" düğmesi, bir satıra tıklayınca açılan düzenleme penceresi ve onaylı silme eylemi. Veriyi bir şemayla
(alanlar ve türleri) ve bir kaynakla (arka ucunla konuşan dört işlev) tarif edersin; `crud`, yetkiler ve "bunu neden
yapıyorsun" gerekçe sorusu dahil `Table`, `Form`, `Dialog` ve `action()`'ı birbirine bağlar. Sayfaya koyacağın hazır bir
element döndürür.

## Ne zaman kullanılır

- Yönetim ekranları: ürünler, kullanıcılar, siparişler; insanların satır eklediği, düzenlediği, sildiği her liste.
- Üretilen ekranın yapamadığı bir şey gerekiyorsa (sihirbaz, satır içi tablo, özel yerleşim): `createTable`, `Table` ve
  `Form` ile kendin kur ya da `crud` kullanıp `rowActions`, `bulkActions` ve `expand` ekle.
- Salt okunur liste: doğrudan `Table` kullan; yalnızca `list` verilen `crud` da çalışır (Yeni / Düzenle / Sil çıkmaz).

## Nasıl çalışır

`crud` bir kez çalışır ve bir element döndürür; parçalar yalnızca verdiğin işlevler için üretilir.

- **Liste.** `mode: "server"` (varsayılan) iken tablo durumunu (sayfa, boyut, sıralama, süzgeçler, arama…)
  `source.list(params)`'a verir ve dönen değeri gösterir: `{ items, total? }` ya da imleçli sayfalama için `{ items,
  nextCursor }`. `mode: "client"` iken `list()` bir kez çağrılır, dizi döndürmelidir; sıralama, süzme ve sayfalama
  tarayıcıda yapılır.
- **Yeni** (yalnızca `source.create` varsa): tablo araç çubuğundaki birincil düğme, form şemasından kurulan bir `Form`'lu
  pencere açar; alanlar şema varsayılanlarıyla başlar. Kaydedince liste yeniden yüklenir.
- **Düzenle** (yalnızca `source.update` varsa): satıra tıklamak ya da satırın Düzenle eylemi pencereyi açar. `get(id)`
  verdiysen önce taze kayıt yüklenir, yoksa satırın kendisi kullanılır. `update`; kimliği, tüm değerleri ve `{ changed,
  reason }` bağlamını alır; `changed` yalnızca kişinin değiştirdiği alanları içerir (PATCH olarak gönder).
- **Sil** (yalnızca `source.remove` varsa): tehlike türünde bir satır eylemi. Satırın `name`, `title` ya da kimliğiyle
  "… silinsin mi?" diye sorar; `reason.remove` verildiyse onun yerine yazılı gerekçe ister ve `remove(id, reason)`'a
  geçirir. "Silindi" bildirimi çıkar ve liste yenilenir.
- Form şeması varsayılan olarak `readonly` alanları çıkarılmış şemadır (tabloda görünür, formda görünmez); `formSchema`
  verirsen o kullanılır. `create` / `update`'in fırlattığı hatalar formda gösterilir; alan hataları (`err.fieldErrors`)
  ilgili alana düşer.
- `can: { create, update, remove }` yetki denetimleridir; kişinin çalıştıramayacağı eylem gizlenir. Kaydederken gerekçe
  sorusu iptal edilirse form açık kalır.

## Parametreler

- `source` — `list(params)` (zorunlu) ve isteğe bağlı `get(id)`, `create(values)`, `update(id, values, { changed,
  reason })`, `remove(id, reason?)`. Eksik işlevin arayüzü de çıkmaz.
- `options.schema` — kayıt türü: sütunlar ve form alanları buradan gelir. Zorunlu.
- `formSchema` — pencere formu için farklı bir şema.
- `title` — istemci kipinde liste önbelleğinin anahtarı olarak da kullanılır; bir sayfadaki farklı `crud`'lara ayrı başlık ver.
- `rowKey` — kimlik alanı, varsayılan `"id"`. `columns` — şema yerine açık tablo sütunları.
- `mode` — `"server"` (varsayılan) ya da `"client"`. `paging` (`true`, `false` ya da `"cursor"`), `pageSize`.
- `rowActions`, `bulkActions` — ek eylemler; Düzenle ve Sil kendiliğinden eklenir. `expand(row)` açılır ayrıntı satırı
  çizer; `empty` satır yokken gösterilecek içeriktir.
- `urlKey` tablo durumunu (sayfa, sıralama, süzgeç) adres çubuğunda o anahtarla tutar; `storageKey` sütun seçimlerini
  tarayıcıda hatırlar.
- `can`, `reason` (`{ save?: n, remove?: n }`, gerekçenin en az uzunluğu), `labels` (`create`, `edit`, `remove` metinleri),
  `dialogSize` (`"sm" | "md" | "lg" | "full"`, varsayılan `"md"`).

## Dönüş değeri

Bir element (araç çubuğu düğmesi ve eylemleriyle bir `Table`). Sayfana koy; elden çıkarılacak bir şey yok.

## Örnek

```tsx
import { crud } from "march/crud";
import { schema } from "march/schema";
import { Page } from "march/ui";

const Product = schema({
  name: { type: "text", required: true, max: 80 },
  price: { type: "money", currency: "EUR", min: 0 },
  status: { type: "pick", options: ["draft", "live"], default: "draft" },
  updatedAt: { type: "datetime", readonly: true },   // shown in the table, not in the form
});

const api = (path: string, init?: RequestInit) => fetch(`/api/products${path}`, init).then((r) => r.json());

const source = {
  list: (p: Record<string, unknown>) => api(`?page=${p["page"]}&size=${p["size"]}&q=${p["search"] ?? ""}`), // { items, total }
  get: (id: unknown) => api(`/${id}`),
  create: (v: object) => api("", { method: "POST", body: JSON.stringify(v) }),
  update: (id: unknown, _v: object, ctx: { changed: object }) => api(`/${id}`, { method: "PATCH", body: JSON.stringify(ctx.changed) }),
  remove: (id: unknown) => api(`/${id}`, { method: "DELETE" }),
};

export function Products() {
  return <Page title="Products">
    {crud(source, { schema: Product, title: "Products", urlKey: "p", reason: { remove: 10 } })}
  </Page>;
}
```

## Sık yapılan hatalar

- Sunucu kipinde `list`'ten çıplak dizi döndürüp sayfalama beklemek: `{ items, total }` döndür (dizi yalnızca `mode:
  "client"` içindir).
- Sunucu yama beklerken güncellemede tüm değerleri göndermek: `ctx.changed` kullan.
- Eksik `create` / `update` / `remove`'un düğmeyi gizlediğini unutmak: "Yeni" çıkmıyorsa `source` ve `can`'a bak.
- İstemci kipinde aynı sayfada aynı `title`'lı iki `crud`: önbellek anahtarını paylaşırlar; her birine ayrı başlık ver.
