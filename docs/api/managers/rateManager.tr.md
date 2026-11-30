`rateManager`, hız sınırı yöneticisinin yaşam döngüsü tutamacıdır; `rateLimit()`'in arkasındaki nesnedir. Debounce,
throttle ve kota birimi almak için `rateLimit()` kullan; sınırlayıcının var olup olmadığını öğrenmek ya da bütün kotaları
ve zamanlayıcıları bir kerede silmek (örneğin oturum kapanırken ya da testler arasında) için bu tutamacı kullan.

## Ne zaman kullanılır

- Çağrıları sınırlamak: `rateLimit()`.
- Bütün yöneticiyi kontrol etmek ya da sıfırlamak: `alive()`, `dispose()`.
- Seçenekler: hız sınırlayıcının henüz seçeneği yoktur (`RateConfig` boştur), yani `configure`'ın değiştireceği bir şey
  yoktur; `configureRateLimit` de bulunmaz.

## Üyeler

- `name`: `"rate"`; olaylarının önekidir (`rate:take`, `rate:blocked`, `rate:reset`, `rate:pause`).
- `get()`: ilk çağrıda oluşturulan örnek. Tepkiseldir: bağlamalar yeniden oluşturulmuş örneği izler.
- `alive()`: örnek var mı.
- `config()`: seçenekler (bugün boş nesne).
- `configure(partial)`: her yönetici gibi seçenekleri birleştirir ve canlı örneği kapatır. Seçenek olmadığından yalnızca
  sıfırlama işi görür.
- `dispose()`: bekleyen her zamanlayıcıyı temizler ve bütün kotaları unutur. Daha önce yapılmış debounce'lu ve throttle'lı
  fonksiyonların bekleyen zamanlayıcıları kaybolur; kotalar sonraki kullanımda sıfırdan oluşturulur.

## Örnek

```ts
import { rateManager, rateLimit } from "march/managers";

const q = rateLimit().quota("export", { limit: 3, per: "1m" });
q.take(); q.take();
console.log(q.remaining());      // 1

rateManager.dispose();           // wipes all quotas and timers

console.log(rateManager.alive()); // false
const again = rateLimit().quota("export", { limit: 3, per: "1m" });
console.log(again.remaining());  // 3: a fresh quota
```

## Sık yapılan hatalar

- `dispose()`'dan sonra eski bir `Quota` nesnesini tutmak: artık kayıtlı değildir; `rateLimit().quota(key, ...)` ile
  yeniden iste.
- Üretim kodunda kullanıcıların kilidini açmak için `dispose()` kullanmak: tek anahtar için `quota.reset()` kullan.
