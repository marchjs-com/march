`fetchJson(url, options?)`, JSON konuşan API'ler için tarayıcının `fetch`'i etrafında küçük bir sarmalayıcıdır. JSON gönderir,
JSON okur ve başarısız bir HTTP durumunu, durum kodunu ve sunucunun mesajını taşıyan gerçek bir `Error`'a çevirir;
böylece `query()` ya da `mutation()` bunu yeniden deneyebilir, gösterebilir ya da kaydedebilir. String alan
`query("/api/users")` zaten bunu kullanır.

## Ne zaman kullanılır

- JSON API çağıran bir `query()` ya da `mutation()` fonksiyonu.
- JSON olmayan her şey (dosyalar, metin, akışlar, FormData gövdeleri): doğrudan `fetch` kullan.
- Farklı hata yönetimi gereken çağrılar: hatayı yakala ya da `fetch` kullan.

## Nasıl çalışır

- İstek: varsayılan `method` `"GET"`tir. `accept: application/json` başlığı her zaman eklenir. `body` verirsen (JSON'a
  çevrilebilen herhangi bir değer) `JSON.stringify` ile gönderilir ve `content-type: application/json` eklenir; senin
  `headers`'ın en son birleştirilir ve kazanır. `signal` iletilir; iptal edilen bir sorgu isteğini de iptal eder.
- Yanıt: gövde JSON olarak ayrıştırılır. Ayrıştırılamıyorsa (boş `204`, HTML) istisna yerine `null` olur; yani başarılı boş
  yanıt `null` döndürür.
- Hata: `response.ok` false ise mesajı sunucunun `message`, `error.message` ya da `title` alanı olan (yoksa
  `HTTP <status>`) bir `Error` fırlatır; `status` ve `body` (ayrıştırılmış JSON ya da `null`) alanları vardır. Ağ hataları
  alttaki `TypeError`'ı fırlatır. İkisi de `query`'nin yeniden denenebilir saydığı hatalardır (5xx, 408, 429, ağ).
- İsteği genel yük dinleyicisine (`onLoad`) bildirir; bir yükleme çubuğu tüm fetch'leri izleyebilir.

## Parametreler

- `url` — bir string ya da `URL`.
- `options.method` — HTTP yöntemi. Varsayılan `"GET"`.
- `options.body` — JSON olarak gönderilen değer.
- `options.headers` — ek başlıklar (örneğin `authorization`).
- `options.signal` — bir `AbortSignal`.

## Dönüş değeri

`Promise<T>`: ayrıştırılmış JSON (boş ya da JSON olmayan gövdede `null`).

## Örnek

```ts
import { fetchJson, mutation, query } from "march/data";

type User = { id: number; name: string };

// read
const users = query<User[]>("/api/users");            // uses fetchJson internally

// write
const rename = mutation((u: User) =>
  fetchJson<User>(`/api/users/${u.id}`, { method: "PATCH", body: { name: u.name }, headers: { authorization: "Bearer …" } }),
{ invalidates: ["/api/users"] });
```

## Sık yapılan hatalar

- `body` olarak `FormData` ya da `Blob` göndermek: string'e çevrilir; `fetch` kullan.
- Yalnızca `Error` alanlarına bakıp `err.status`'u yok saymak: 401'i 500'den ayırmak için kullan.
- Gövdenin hep var olduğunu varsaymak: `null`'ı denetle.
