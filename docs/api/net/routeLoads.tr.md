`routeLoads(net?)`, **sayfaların** (yönlendirici rotaları) ve **tembel parçaların** (`lazy()` parçaları) yüklenmesini
hangi `Net` örneğinin taşıyacağını belirler. Bu dosyalar `net` üzerinden geçince, her istek gibi öncelik kurallarından,
artan beklemeli yeniden denemeden, olaylardan (`net:start`, `net:done`, `net:error`) ve bekleyen sayacından yararlanır;
böylece sayfa açılırken bağlantı kararsızsa ekran boş kalmaz, yükleme yeniden denenir.

## Ne zaman kullanılır

Çoğunlukla hiçbir şey yapmazsın: `march/net`'i içe aktarmak varsayılan `net` için `routeLoads()`'ı zaten çağırır.
Kendin çağıracaksan nedenler:

- sayfa yüklemelerini **başka** bir `Net` üzerinden (kendi ara katmanı ya da sınırları olan ikinci bir örnek) geçirmek;
- `routeLoads(null)` ile kapatmak: yüklemeler yeniden deneme ve olay olmadan doğrudan yükleyiciyi çağırır (çok küçük
  uygulamalar ya da düz davranış isteyen testler).

## Nasıl çalışır

`routeLoads`, DOM katmanına bir yükleme çalıştırıcısı yerleştirir. Her sayfa ya da parça yüklemesi o Net'te bir
`request({ run })` olur; ayarlar şunlardır:

- `category` sayfalar için `"route"`, tembel parçalar için `"part"`; `key` `load:<tür>:<ad>`;
- `priority` sayfalar için `"route"` (veri isteklerinin önüne geçer, ön yüklemeleri bekletir), parçalar için `"data"`;
- `policy: "parallel"`, `retry: 2` ve `idempotent: true`: bir modülü iki kez yüklemek zararsızdır.

Taşıyıcı kullanılmaz: `run` dinamik `import()`'u çağırır ve sonucu (modül) yanıt olur.

## Parametreler

- `n` — kullanılacak `Net`. Varsayılan: uygulamanın `net`'i. `null`: Net olmadan doğrudan yükle.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { net, createNet, routeLoads } from "march/net";

// a dedicated Net: page loads retry 4 times, nothing else is affected
const loader = createNet({ retry: { count: 4 } });
routeLoads(loader);

// plain loads again (no retry, no net events)
routeLoads(null);

// back to the default
routeLoads();

// a global progress bar can watch page loads
const loadingPage = () => net.pending("route") > 0;
```

## Sık yapılan hatalar

- `net.pending("route")` değerinin başka bir örneğin yüklemelerini saymasını beklemek: sayaçlar, işi yürüten `Net`'e
  aittir.
- `routeLoads(null)` yapıp unutmak: sonrasında başarısız bir parça yeniden denenmez; varsayılanı `routeLoads()` ile geri
  getir.
