`setThrottle(profile)`, sayfanın hangi ağdaymış gibi davranacağını seçer. Ardından, sınırlayıcıdan geçen istekler
profilin gecikmesi kadar bekler, giden hızla yüklenir, gelen hızla iner; profil çevrimdışıysa hemen başarısız olur.
NetworkThrottle paneli bir hazır ayara tıkladığında ya da bir kaydırıcıyı oynattığında bunu çağırır; sen de koddan, bir
testten ya da bir kısayoldan çağırabilirsin.

## Ne zaman kullanılır

- Paneli göstermeden sınırlayıcıyı sürmek için (bir yükleniyor durumunun otomatik testi, "yavaş ağı dene" menü öğesi).
- Kaydedilmiş bir ağı açılışta geri koymak için.
- Sınırı kaldırmak için: `setThrottle(null)` ya da `setThrottle({})`.

Profil atamak `fetch`'i kendiliğinden sarmaz. Önce birinin `installThrottle()` çağırması gerekir; ekranda duran bir
`<NetworkThrottle />` bunu senin yerine yapar.

## Parametreler

- `profile` — `{ offline?, down?, up?, latency? }` ya da `null`. `down` / `up`: kbit/s (`null`, `0` ya da yok: o yönde
  sınır yok). `latency`: her istek yanıtlanmadan önce eklenen ms. `offline: true`: her istek `TypeError` ile başarısız
  olur. `null` ya da `{}`: hiç sınır yok.

Nesne kopyalanır; kendi nesneni sonradan değiştirmen bir şey yapmaz. `onThrottle()` ile kayıtlı her dinleyici çağrılır.

## Örnek

```ts
import { setThrottle, installThrottle } from "march/ui";

const uninstall = installThrottle();            // wrap fetch / XMLHttpRequest once

// "Slow 3G": 400 kbit/s both ways and two seconds of latency
setThrottle({ down: 400, up: 400, latency: 2000 });
const res = await fetch("/api/report");         // answered after ~2 s, body paced at 400 kbit/s

setThrottle({ offline: true });                 // the next request rejects
setThrottle(null);                              // back to full speed
uninstall();
```

## Sık yapılan hatalar

- `installThrottle()` çağırmayı unutmak: profil değişir ama hiçbir şey yavaşlamaz.
- Birimi karıştırmak: birim saniyedeki kilobit'tir, kilobayt değil. `down: 8000` ile 1 MB'lık bir dosya bir saniye
  sürer.
- Yoldaki isteklerin baştan başlamasını beklemek: bekleyen bir istek bekleyişini sürdürür; yeni profil, hızı hâlâ
  ayarlanacak veriye ve sonraki isteklere uygulanır.
