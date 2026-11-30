`mapParams(params, names?, cursorMode?)`, tablonun sunucuya gönderdiği parametreleri API'nizin beklediği adlara uyarlar. Tablo
her zaman aynı sözlükle konuşur: `page`, `size`, `offset`, `cursor`, `sort`, `filters`, `search`. Gerçek API'ler ise `limit` ve
`skip`, ya da `pageSize`, ya da `order=-name` der. `createTable()` / `<Table>` üzerindeki `paramNames` çeviriyi tarif eder, bu
fonksiyon da onu uygular. `createTable`, `source`'un argümanını kurmak için bunu sizin yerinize çağırır; siz de bir
eşlemeyi test etmek ya da aynı isteği başka yerde kurmak için çağırırsınız.

## Ne zaman kullanılır

- API'niz başka parametre adları kullanıyor, yalnız bir kısmını istiyor ya da `sort`'u kendi biçiminde bekliyorsa: tabloda
  **paramNames** ayarlayın (işi bu fonksiyon yapar).
- API `page`, `size`, `sort`, `filters` ve `search`'ü olduğu gibi kabul ediyorsa: hiçbir şey ayarlamayın.
- Tablo olmadan bir eşlemenin ne ürettiğini denetlemek: örnek bir sorguyla `mapParams` çağırın.

## Parametreler

- `params` — tablonun sorgusu: `{ page, size, offset, cursor, sort, filters, search }` (`sort` `{ key, dir }` listesi,
  `filters` boş olmayan süzgeç değerlerinin nesnesi, `offset` `(page - 1) * size`).
- `names` — eşleme ya da hiçbiri. Şunlardan biri:
  - `(params) => nesne` fonksiyonu: her şeyi alır ve gönderilecek olanı aynen döndürür (imleç kipi süzmesi uygulanmaz);
  - parametre adıyla anahtarlanmış bir nesne; her değer
    - metinse: altında gönderileceği ad (`size: "limit"`),
    - `null` ya da `false` ise: gönderme (`page: null`),
    - `(value, params) => nesne` fonksiyonuysa: döndürdüğü anahtarlar isteğe eklenir; böylece bir parametre birkaç
      parametreye dönüşebilir (`sort: (s) => ({ order: s.map(…).join(",") })`),
    - yazılmamışsa: kendi adıyla gönderilir.
- `cursorMode` — true ise `page` ve `offset` atılır (sunucu `cursor` ile sayfalar); false ya da verilmezse `cursor` atılır.
  Tablo `paging === "cursor"` değerini geçirir.

## Dönüş değeri

API'nize gönderilecek parametrelerin düz nesnesi. Tablonun sözlüğünde olmayan anahtarlar olduğu gibi geçer.

## Örnek

```ts
import { mapParams, createTable } from "march/table";

const query = { page: 3, size: 20, offset: 40, cursor: null, sort: [{ key: "name", dir: "desc" }], filters: {}, search: "ada" };

mapParams(query, { size: "limit", offset: "skip", page: null, search: "q", sort: (s: typeof query.sort) => ({ order: s.map((x) => (x.dir === "desc" ? "-" : "") + x.key).join(",") }) });
// { limit: 20, skip: 40, order: "-name", filters: {}, q: "ada" }

// the same mapping on a table: source receives the mapped object
const users = createTable({
  paramNames: { size: "limit", offset: "skip", page: null },
  source: async (p, { signal }) => (await fetch(`/api/users?limit=${p.limit}&skip=${p.skip}`, { signal })).json(),
});
```

## Sık yapılan hatalar

- API'nin ihtiyaç duyduğu `page`'i `null`'a eşlemek: artık hiçbir yer onu göndermez. Yalnız sunucunun yok saydığını atın.
- Dokunmadığınız anahtarları döndürmeyen bir fonksiyon eşleyici: fonksiyon biçimi her şeyin yerini alır; hâlâ ihtiyacınız
  olanı kopyalayın (`{ ...p, limit: p.size }`).
- `sort`'un `{ key, dir }` listesi olduğunu unutmak: düz yeniden adlandırma tüm diziyi gönderir; API'nize göre biçimlemek
  için fonksiyon değeri kullanın.
