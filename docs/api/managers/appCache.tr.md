`appCache()` uygulamanın bellek içi önbelleğini döndürür: elde edilmesi pahalı değerleri (sunucu yanıtı, ağır bir
hesap) saklayıp ikinci istekte tekrar yapmak yerine anında cevap vermenizi sağlar. Sade bir `Map`'in yapmadıklarını
ekler: değerler belli süre sonra eskir (TTL), büyüdüğünde en az kullanılan kayıtlar atılır, kayıtlar etiketlerle
gruplanıp birlikte silinebilir ve `wrap`, aynı anda aynı şeyi isteyen on bileşenin on değil tek istek yapmasını sağlar.

## Ne zaman kullanılır

- Aynı veri birkaç yerde gerekiyor ya da kısa süre sonra yeniden ziyaret ediliyor: kullanıcı profili, döviz kurları,
  arama sonucu.
- Bir değişiklikten sonra ilgili verileri tek hamlede tazelemek istiyorsanız: kayıtlara etiket verin, sonra
  `invalidate(etiket)`.
- Kalıcı ya da çevrimdışı depolama için değil: bu önbellek bellektedir, sayfa yenilenince gider. `storage()` veya `db`
  modülünü kullanın.
- `net` ile istek önbelleği: `net`'in kendi istek önbelleği vardır; `follow(onInvalidate)` ikisini bağlar, böylece
  `net.invalidate("users")` ikisini de temizler.

## Nasıl çalışır

`appCache()` ilk çağrıda tek ortak örneği oluşturur. Kayıtların bir **değeri**, **saklanma zamanı**, **ttl**'i ve
**etiketleri** vardır. Kayıt, yaşı ttl'den küçükken *taze*, ondan sonra `staleFor` süresince (varsayılan bir saat)
*bayat*, sonra ölüdür. `0` ttl hiç eskimez. ttl milisaniye ya da `"30s"`, `"5m"`, `"1h"` gibi bir metindir.

- `set(key, value, { ttl?, tags? })`: saklar ve değeri döndürür. `maxEntries` (500) aşılınca en az kullanılan kayıt atılır.
- `get(key)`: taze değeri döndürür, yoksa `undefined` (ıska; ölü kayıt silinir). İsabet, kaydı en son kullanılan yapar.
  Bayat kayıt `get` ile dönmez.
- `peek(key)`: taze **ya da bayat** değer, isabet saymadan (geliştirici araçları için).
- `has(key)` / `delete(key)` / `clear()`.
- `wrap(key, load, { ttl?, tags?, swr? })`: önbellekteki değeri döndürür; yoksa `load`'u (eşzamanlı ya da asenkron)
  çağırır, sonucu saklar ve döndürür. Aynı anahtar için bir yükleme sürerken diğer çağrılar onu paylaşır. `swr: true`
  ile bayat değer hemen döner ve arka planda tazelenir (başarısız tazeleme yönetici kanalına bildirilir, fırlatılmaz).
  `load` hataları reddeder ve önbelleğe alınmaz.
- `invalidate(tagOrPrefix)`: o etikete sahip **veya** anahtarı o metinle başlayan kayıtları siler; kaç tane olduğunu
  döndürür.
- `follow(hook)`: başka bir katmanın geçersiz kılma kancasını bağlar (örneğe bakın); `off` döndürür.
- `stats()` ve `entries()` reaktiftir (isabet, ıska, set, çıkarma, boyut; kayıt başına yaş, ttl, bayatlık, isabet) ve
  bir mikro görevde güncellenir; panelde göstermek güvenlidir.

## Örnek

```ts
import { appCache } from "march/managers";
import { net, onInvalidate } from "march/net";

const cache = appCache();
cache.follow(onInvalidate);                      // net.invalidate("users") now clears this cache too

export const loadUser = (id: string) =>
  cache.wrap(`users:${id}`, () => net.get(`/api/users/${id}`), {
    ttl: "1m",
    tags: ["users"],
    swr: true,                                   // show the stale copy while refreshing
  });

export const rename = async (id: string, name: string) => {
  await net.post(`/api/users/${id}`, { name });
  cache.invalidate("users");                     // by tag: drops every user entry
};
```

## Sık yapılan hatalar

- Bir parametreyi atlayan anahtarlar (`` `users:${id}` `` yerine `"user"`): tek bir kullanıcı herkese sunulur.
- `get`'ten bayat değer beklemek; `wrap` ile `swr: true` ya da `peek` kullanın.
- Sayfanın tamamı tarafından paylaşılan önbelleğe gizli ya da kullanıcıya özel veri koymak; çıkışta `clear()` çağırın.
- `invalidate("user")`, anahtarı yalnızca `user` ile başlayan kayıtları da (`"username:ada"` gibi) siler.
