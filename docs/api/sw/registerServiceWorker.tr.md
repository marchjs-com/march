`registerServiceWorker(options)`, March'ın çevrimdışı önbelleğini açar. Service worker, tarayıcının sayfadan ayrı olarak
arka planda çalıştırdığı bir betiktir; ağ yavaşken ya da yokken istekleri önbellekten yanıtlayabilir. Özelliği
`march.config.js`'te `sw: true` ile açarsın (derleme `sw.js`'i yazar) ve bu dosyayı kaydetmek için açılışta bu fonksiyonu
bir kez çağırırsın. İlk ziyaretten sonra derlenmiş parçalar ağ yerine önbellekten yüklenir ve uygulama çevrimdışı
açılabilir.

## Ne zaman kullanılır

- Tekrar ziyaretlerde hızlı açılması ya da kötü bağlantıda çalışması gereken uygulama: **registerServiceWorker**.
- Kullanıcıya yeni sürümün beklediğini söylemek: `onUpdate` ver, "Yeniden yükle" düğmenden `applyUpdate()` çağır.
- Önbelleği kaldırmak ("çevrimdışı verileri temizle" ayarı): **unregisterServiceWorker**.
- Durumu arayüzde okumak: **swState**.

## Nasıl çalışır

Worker her parçayı ilk geldiğinde önbelleğe alır (önce önbellek; derlenmiş adlar özet içerir ve asla değişmez), sayfaları
önce ağdan ve çevrimdışı yedekle sunar, yeni sürüm etkinleşince eski sürümlerin önbelleklerini siler.

- Service worker desteği yoksa ya da sayfa `http:` / `https:` değilse (örneğin `file://`) hiçbir şey olmaz: `swState`
  `"unsupported"` olur ve promise `null` ile çözülür.
- Aksi halde `swState` `"installing"`, sonra `"ready"` olur. Yeni sürüm kurulduğunda ve sayfayı hâlâ eski sürüm
  denetliyorsa `swState` `"update"` olur ve `onUpdate` çağrılır; sen `applyUpdate()` çağırana kadar sayfa eski sürümle
  çalışır.
- `require-trusted-types-for 'script'` içeren katı bir CSP altında URL bir Trusted Types politikasından gelmelidir.
  March `march-sw` adında bir politika oluşturur (yalnızca aynı kökenli `.js` URL'leri); CSP bunu listelemelidir:
  `trusted-types march-sw`. İzin yoksa `swState` `"blocked"` olur. Başka her hata `"error"` verir. Fonksiyon hiç hata
  fırlatmaz.
- CSP ayrıca `worker-src 'self'` (ya da `script-src 'self'`) ister.

## Parametreler

- `options.url` — worker'ın sayfaya göre konumu. Varsayılan `"sw.js"` (`index.html`'in yanında).
- `options.onUpdate` — `(registration) => void`; yeni sürüm beklerken çağrılır.
- `options.onReady` — `(registration) => void`; worker sayfayı denetlemeye başlayınca çağrılır (ilk ziyarette etkinleşmeden
  sonra).

## Dönüş değeri

`ServiceWorkerRegistration` promise'i; desteklenmiyorsa, engellenmişse ya da başarısızsa `null`.

## Örnek

```tsx
import { registerServiceWorker, applyUpdate, swState } from "march/sw";
import { toast } from "march/ui";

// once, in main.tsx
void registerServiceWorker({
  onUpdate: () => toast("A new version is ready", { action: { label: "Reload", onClick: applyUpdate } }),
});

// anywhere: show the state
const Badge = () => <span>{() => swState() === "ready" ? "Available offline" : ""}</span>;
```

## Sık yapılan hatalar

- Yapılandırmada `sw: true` olmadan çağırmak: `sw.js` yoktur, kayıt başarısız olur ve `swState` `"error"` olur.
- Trusted Types'lı ama `march-sw`'siz CSP: durum `"blocked"` olur; politika adını ekle.
- Güncellemenin kendiliğinden uygulanmasını beklemek: eski sürüm `applyUpdate()` çağrılana kadar kalır.
