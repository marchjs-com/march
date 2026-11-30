`disposeRateLimit()` hız sınırı (rate limit) yöneticisini kapatır. Bu yönetici uygulamanın debounce, throttle ve kota
durumunu tutar (örneğin "dakikada 3 dışa aktarma"). `disposeRateLimit()` bekleyen her zamanlayıcıyı iptal eder, her kotayı
unutur ve bir şey döndürmez.

## Ne zaman kullanılır

- Çıkış yaparken: sonraki kullanıcı öncekinin tükenmiş kotalarını devralmamalı.
- Test temizliği: sonraki testte bekleyen zamanlayıcı tetiklenmesin.
- `configureRateLimit` yoktur (yöneticinin seçeneği yok), bu yüzden her şeyi sıfırlamanın tek yolu dispose'tur.
- Yalnızca tek bir kotayı sıfırlamak için: `rateLimit().quota("export", …).reset()`.

## Nasıl çalışır

Sınırlayıcının kurduğu her zamanlayıcıyı temizler: bekleyen debounce ve throttle çağrıları, kota yenileme zamanlayıcıları;
ayrıca tüm kotaları (`pause(key, ms)` ile başlatılan duraklatma dahil) unutur. **Bekleyen bir debounce çağrısı hiç
çalıştırılmaz**: boşaltılmaz, atılır. Son çağrının yapılması gerekiyorsa önce debounce fonksiyonunda `flush()` çağır.
Dispose'tan önce `debounce` ve `throttle`'ın döndürdüğü fonksiyonlar sıradan fonksiyon olarak çalışmaya devam eder ama
zamanlayıcıları artık izlenmez; sonraki `rateLimit()` çağrısından yenilerini oluştur.

## Örnek

```ts
import { rateLimit, disposeRateLimit } from "march/managers";

const save = rateLimit().debounce(() => api.save(doc), 500);
const exports = rateLimit().quota("export", { limit: 3, per: "1m" });
exports.take();
console.log(exports.remaining());   // 2

save.flush();                       // run the waiting save before dropping the timers
disposeRateLimit();

console.log(rateLimit().quota("export", { limit: 3, per: "1m" }).remaining()); // 3: a fresh quota
```

## Sık yapılan hatalar

- Bekleyen bir debounce varken dispose edip son çağrısını kaybetmek: önce flush et.
- Dispose öncesi kota nesnelerini yeniden kullanmak: `rateLimit().quota(...)`'u yeniden iste.
