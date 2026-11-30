`throttledFetch(raw, input, init?, kind?)`, tek bir isteği ağ sınırlayıcıdan geçirerek gönderir. `installThrottle()`'ın
kurduğu sarılmış `window.fetch`'in arkasındaki işlevdir. Sayfanın `fetch`'ini sarmadan yalnızca bir isteği yavaşlatmak
istediğinde ya da kendi fetch gerçeklemeni (sahte sunucu, service worker istemcisi) kullandığında kendin çağırırsın.

## Parametreler

- `raw` — ağla gerçekten konuşan `fetch` işlevi (`fetch` ya da sahte olanın). Sınırlayıcı onu bekleyişten sonra çağırır.
- `input` — `fetch`'te olduğu gibi URL dizesi, `URL` ya da `Request`.
- `init` — olağan `RequestInit`. Yükleme süresini hesaplamak için `body` boyutu ölçülür (dize, Blob, ArrayBuffer / tipli
  dizi, URLSearchParams, FormData); diğer gövdeler 0 bayt sayılır.
- `kind` — `throttleRequests()` içinde isteğin etiketi: `"fetch"` (varsayılan), `"xhr"`, `"module"` ya da `"chunk"`.

## Dönüş değeri

Gerçek yanıt gibi davranan ama gövdesi mevcut gelen bant genişliğinde 8 KB'lık parçalarla akan bir
`Promise<Response>`. `status`, `headers`, `url`, `redirected` ve `type` kopyalanır. Bekleyiş, ilk bayt ve bitiş
isteğin kaydına yazılır.

## Nasıl çalışır

1. İstek kaydedilir (şelalede görünür).
2. `latency` artı `gövde bayt × 8 / up` ms bekler. Profil çevrimdışıysa 20 ms bekler ve
   `TypeError: Failed to fetch (offline: network throttle)` ile reddeder.
3. `raw` çağrılır; ondan gelen ağ hatası `failed` diye kaydedilir ve yeniden fırlatılır.
4. Yanıt gövdesi gerçek yanıttan okunur ve yavaşça yeniden yayılır. Gelen hız parça başına okunur; yani indirme
   sırasında yapılan bir `setThrottle()` kalan kısmın hızını değiştirir.

Kapsamı ve `throttleBypass()`'ı yok sayar: onu çağırmak her zaman yavaşlatır (yalnızca profilin kendi sınırları geçerli).

## Örnek

```ts
import { throttledFetch, setThrottle } from "march/ui";

setThrottle({ down: 1440, up: 675, latency: 563 });   // "Fast 3G"
const real = globalThis.fetch.bind(globalThis);

// Slow one request only; the rest of the app keeps full speed
const res = await throttledFetch(real, "/api/report.json");
const report = await res.json();
```

## Sık yapılan hatalar

- `installThrottle()` sonrası sarılmış `fetch`'i `raw` olarak vermek: istek iki kez yavaşlar. Gerçeğini kurulumdan önce
  al.
- Gövdeyi okumamak: indirme akış okundukça tembelce hızlandırılır; okunmayan yanıt hiç bitmez.
