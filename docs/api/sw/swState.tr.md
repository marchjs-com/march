`swState`, çevrimdışı önbelleğin (service worker) şu an ne yaptığını söyleyen bir sinyaldir. JSX'te ya da türetilmiş
değerde `swState()` diye okursan durum değişince arayüz kendiliğinden güncellenir; böylece geri çağrı bağlamadan
"Çevrimdışı kullanılabilir" rozeti, "Güncelleme var" şeridi ya da bir uyarı gösterebilirsin.

## Ne zaman kullanılır

- Worker'ın durumunu arayüzde göstermek: **swState**.
- Yeni sürüme ya da hazır olmaya bir kez tepki vermek: `registerServiceWorker`'ın `onUpdate` / `onReady` geri çağrıları.

## Değerler

- `"off"` — başlangıç değeri: henüz kayıt yok ya da `unregisterServiceWorker()` çalıştı.
- `"unsupported"` — tarayıcıda service worker yok ya da sayfa `http:` / `https:` ile sunulmuyor.
- `"installing"` — kayıt başladı; worker indiriliyor ve kuruluyor.
- `"ready"` — worker sayfayı denetliyor (parçalar ve sayfalar önbellekte; uygulama çevrimdışı açılabilir).
- `"update"` — yeni sürüm kuruldu ve bekliyor; geçmek için `applyUpdate()` çağır. Worker hazır olsa bile `"update"`
  olarak kalır.
- `"blocked"` — Trusted Types'lı bir CSP kaydı reddetti; politikaya `trusted-types march-sw` ile izin ver.
- `"error"` — kayıt başka bir nedenle başarısız oldu (örneğin `sw: true` olmadığı için `sw.js` yok).

## Nasıl çalışır

`march/sw`'dan dışa aktarılan sıradan bir March sinyalidir; yalnızca `registerServiceWorker`,
`unregisterServiceWorker` ve güncelleme akışı ona yazar. Kendin ayarlama.

## Örnek

```tsx
import { swState } from "march/sw";

function OfflineStatus() {
  const label = () => {
    switch (swState()) {
      case "ready": return "Available offline";
      case "update": return "Update available";
      case "blocked": return "Offline mode blocked by the site policy";
      default: return "";
    }
  };
  return <span class="muted">{label}</span>;
}
```

## Sık yapılan hatalar

- `swState`'i çağırmadan okumak: değer `swState()`'tir.
- `"off"`'u başarısızlık saymak: yalnızca "başlamadı" demektir. Önce `registerServiceWorker()` çağır.
