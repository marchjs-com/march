`Api`, bir arka ucu tek yerde tanımlamak için temel sınıftır. Onu genişletir, bir `base` yolu verir ve her uç nokta için bir
alan tanımlarsın (`list = this.get<User[]>("/")`). Her alan, `await` edebileceğin tipli bir fonksiyona dönüşür; ayrıca
kendi URL'sini, önbellek anahtarını, reaktif bir `march/data` sorgusuna nasıl dönüşeceğini ve değiştirdiği şeyi
yenileyen bir mutasyona nasıl dönüşeceğini bilir. Sınıfın kendi durumu yoktur: her çağrı `Net`'ten geçer; yani yeniden
deneme, iptal, önbellek, çevrimdışı yönetimi ve hata raporları geçerlidir.

## Ne zaman kullanılır

- Birkaç yerden kullanılan tek bir kaynağın (kullanıcılar, faturalar) uç noktaları: yollar, tipler ve önbellek
  kuralları tek dosyada dursun diye bir **`Api`** sınıfı.
- Tek yerde tek bir çağrı: `net.get<User>("/users/1")` daha kısadır.
- Canlı mesajlar: aynı sınıfta `this.stream<T>("ws:/…")` tanımla (aşağıda).

## Nasıl çalışır

Sınıfı `new` ile kurmazsın; sınıf başına tek paylaşılan örnek döndüren `api(UsersApi)` kullan (ya da başka bir `Net`'e
bağlı: `api(UsersApi, { net: testNet })`).

Sınıf alanları:

- `base` — her uç nokta yolunun öneki (`"/users"`). Şemayla başlayan bir yol (`ws:/…`, `https://…`) olduğu gibi kullanılır.
- `category` — varsayılan istek kategorisi. Verilmezse `base`'in ilk parçası kullanılır (`"/users"` için `"users"`;
  `base` yoksa `"api"`). Kategori `latest`/`queue` politikalarını, `net.pending(category)` ve geçersiz kılmayı yönetir.
- `defaults` — sınıfın her uç noktasına katılan `CallOptions` (`{ timeout: 5000, retry: 1 }`). Öncelik, sonuncu kazanır:
  `defaults`, uç noktanın kendi seçenekleri, çağrının seçenekleri.
- `net` — kullanılacak `Net`; `api()` ayarlar, yoksa ortak `net`.

Uç nokta üreticileri (protected, alan başlatıcılarında çağır): `get`, `post`, `put`, `patch`, `delete` (önce sonuç tipi,
sonra değişken tipi: `this.patch<User, Partial<User> & { id: string }>("/:id")`), `(path, options)` alır. `options`
herhangi bir istek seçeneği (`cache`, `invalidates`, `category`, `timeout` …) artı `schema` olabilir.

Uç nokta `(vars?, callOptions?) => Promise<R>` biçiminde bir fonksiyondur:

- Yoldaki `:name` yer tutucuları `vars`'ın aynı adlı anahtarlarıyla doldurulur (URL kodlanır). Kalan anahtarlar
  GET/DELETE/HEAD'de **sorgu dizesine**, POST/PUT/PATCH'te **JSON gövdeye** gider. `FormData`, dizi ve diğer düz olmayan
  değerler gövde olarak olduğu gibi gönderilir.
- `schema` yanıtı doğrular: bir fonksiyon, `parse`'lı (zod benzeri) ya da `validate`'li (march/schema; `{ ok, errors }`
  döndürür) bir nesne. Başarısızlık `validation` tipinde bir `AppError` fırlatır. Dizi yanıtta her öğe doğrulanır.
- `endpoint.key(vars)` `march/data` anahtarı olan `[category, path, vars ?? null]`; `endpoint.url(vars)` oluşan URL;
  `endpoint.method` ve `endpoint.path` salt okunur.
- `endpoint.query(vars?, options?)` bir `march/data` sorgusu döndürür. `vars` sinyal okuyan bir fonksiyon olabilir; bunlar
  değişince sorgu yeniden getirilir. Yeniden deneme net'e bırakılır (sorguda `retry: 0`).
- `endpoint.mutation(options?)` bir mutasyon döndürür. Uç noktaya `invalidates: ["users"]` koyarsan başarıdan sonra net o
  kategorinin önbelleğini temizler ve ona bağlı veri sorgularını yeniden getirir.
- `cache()` middleware'inin arka plan yenilemesi de uç noktadan kurulan sorguları tazeler.

`this.stream<T>(url)` canlı bir akış tanımlar: `subscribe(fn, { signal })` abonelikten çıkma fonksiyonu döndürür ve sahip
(owner) ile otomatik temizlenir; `latest()` son mesajı tutan bir sinyal döndürür. `stream` metodu olan bir taşıyıcı
(`ws`, `sse`) gerekir.

## Örnek

```tsx
import { Api, api } from "march/net";

interface User { id: string; name: string; email: string }

class UsersApi extends Api {
  base = "/api/users";
  defaults = { timeout: 8_000 };

  list = this.get<User[]>("/", { cache: "5m" });
  byId = this.get<User, { id: string }>("/:id", { cache: "1m" });
  rename = this.patch<User, { id: string; name: string }>("/:id", { invalidates: ["users"] });
  live = this.stream<{ id: string; online: boolean }>("ws:/api/users/presence");
}
export const users = api(UsersApi);

export function UserList() {
  const list = users.list.query();               // reactive query, key ["users", "/", null]
  const rename = users.rename.mutation();        // refreshes the list after success
  return (
    <ul>
      <For each={list() ?? []}>{(u) => (
        <li>{u().name} <button on:click={() => rename({ id: u().id, name: "Ada" })}>Rename</button></li>
      )}</For>
    </ul>
  );
}
```

## Sık yapılan hatalar

- `get` ile tanımlanan uç noktada değişkenlerin gövdede gitmesini beklemek: GET değişkenleri sorgu dizesine gider.
- Kimliği hem yola hem gövdeye koymak: `:name` ile eşleşen anahtarlar sorgudan ya da gövdeden çıkarılır.
- `new UsersApi()` ile kurmak: ortak `Net` bağlantısı olmayan, ayrı durumlu bir örnek elde edersin; `api()` kullan.
- Yazma uç noktasında `invalidates` unutmak: listeler önbellek süresi dolana kadar eski veriyi gösterir.
- `stream`'i düz `http` ile kullanmak: yalnız `stream` uygulayan taşıyıcılar (`ws`, `sse`) çalışır.
