`cache(options?)`, GET yanıtlarını bellekte tutan ve stale-while-revalidate (eskiyi göster, arkada yenile) fikriyle yeniden
sunan bir middleware'dir: elindekini hemen göster, eskidiyse sessizce arka planda tazele. Bir sayfaya geri dönmeyi,
diyaloğu yeniden açmayı ya da aynı sorguyu tekrar çalıştırmayı anlık hissettirir ve sunucunun iki kez görmesi gerekmeyen
istekleri azaltır.

## Ne zaman kullanılır

- Yavaş değişen okumalar (profil, ayarlar, listeler) ve ilk önce 5 dakikalık veriyi göstermenin sorun olmadığı yerler.
- `Api` uç noktalarında `cache: "5m"` kullanıyorsan ve bunun işlemesini istiyorsan: **`cache()` kurulmadıkça seçenek hiçbir
  şey yapmaz**.
- Her zaman taze olması gereken veri (bakiye, canlı durum) için değil; bu çağrılarda `cache` verme ya da kısa süre ver.

## Parametreler

`cache({ maxEntries?, maxAge? })`:

- `maxEntries` — kaç yanıt tutulacağı, varsayılan 200. Sınır aşılınca en eski kayıt atılır.
- `maxAge` — bir kaydın artık asla sunulmayacağı üst sınır; ms ya da `"30s" / "5m" / "1h" / "1d"`. Varsayılan `"1d"`.

Her istek `cache` istek seçeneğiyle katılır (tazelik, aynı birimler, örneğin `cache: "5m"`). Verilmezse istek
önbelleğe alınmaz. Yalnız GET istekleri ve yalnız `ok` yanıtlar önbelleğe alınır.

## Nasıl çalışır

Önbelleğe alınabilir istek için anahtar, `meta.cacheKey` verilmedikçe isteğin `key`'idir (yöntem + url + sorgu):

1. **Taze** (`cache`'ten genç): kayıtlı yanıt `from: "cache"` ile hemen döner, ağ çağrısı yapılmaz.
2. **Bayat** (`cache`'ten eski ama `maxAge`'den genç): kayıtlı yanıt yine hemen döner ve arka plandaki bir istek kaydı
   tazeler (`policy: "dedupe"`, hatalar yutulur ve raporlanmaz). Bitince `net:revalidate` tetiklenir ve `Api`
   uç noktalarından kurulan sorgular yeniden getirilir.
3. **Yok ya da çok eski**: istek ağa gider ve başarılı yanıtı saklanır.

`net.invalidate(prefix)` kategorisi ya da anahtarı `prefix` ile başlayan kayıtları siler; yazma isteğindeki `invalidates:
["users"]` başarıdan sonra aynısını yapar. Depo `net.store`'dadır; her `Net`'in kendi önbelleği vardır ve sayfa
yenilenince kaybolur.

## Örnek

```ts
import { net, cache } from "march/net";

net.use(cache({ maxEntries: 100, maxAge: "1h" }));

// First call hits the network. Calls within 5 minutes return instantly from memory.
// After 5 minutes: the old data is returned immediately and refreshed in the background.
const profile = await net.get<Profile>("/api/me", { category: "profile", cache: "5m" });

// A write clears the cached profile so the next read is fresh
await net.patch("/api/me", { name: "Ada" }, { invalidates: ["profile"] });

// Know when a background refresh finished
net.on("net:revalidate", ({ ctx }) => console.debug("refreshed", ctx.req.url));
```

## Sık yapılan hatalar

- `cache()`'i kurup istek başına `cache` seçeneğini unutmak: hiçbir şey önbelleğe alınmaz.
- Kullanıcıya özel veriyi çıkışta temizlememek: `net.store.clear()` ya da `net.invalidate(category)` çağır.
- `Accept-Language` ya da `Authorization` başlığının kayıtları ayırmasını beklemek: anahtar başlıkları yok sayar;
  `meta.cacheKey` kullan.
- `res.from`'a bakıp verinin güncel olduğunu sanmak: `"cache"` yenileme sürerken bayat olabilir.
