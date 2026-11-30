`windowManager`, pencere yöneticisinin kendisinin tutamacıdır: `appWindow()`, `configureWindow()` ve `disposeWindow()`'un
arkasındaki tembel oluşturulan tekil nesne. Pencere yöneticisi bu sekmenin görünürlüğünü, odağını ve aynı uygulamanın
diğer açık sekmelerini izler; `windowManager` onun yaşam döngüsünü ve seçeneklerini yönetir.

## Ne zaman kullanılır

- Sekmelerin birbirini bulma biçimini değiştirmek: BroadcastChannel adı, kalp atışı aralığı, sessiz kalan sekmenin
  gitmiş sayılacağı süre.
- Yöneticiyi başlatmadan `alive()` denetlemek (başlatmak bir BroadcastChannel ve bir zamanlayıcı açar).
- `visible()`, `leader()`, `count()` okumak ya da sekmeler arasında `broadcast()` yapmak için `appWindow()` kullan.

## Nasıl çalışır

Yönetici bir ayar (varsayılanlar: `channel: "march:window"`, `heartbeat: 2000` ms, `ttl: 6000` ms) ve en fazla bir canlı
`AppWindow` tutar. `get()` onu kendi reaktif kökünde oluşturur: sekmeyi bir `hello` ile duyurur, sonra her `heartbeat`
ms'de bir `ping` gönderir ve `ttl` ms boyunca ses çıkarmayan sekmeleri düşürür (kapanan sekme `pagehide`'da `bye` der). En
eski sekme liderdir. `configure(kısmi)` seçenekleri birleştirir ve canlı örneği kapatır; bu `bye` gönderir, kanalı kapatır
ve dinleyicileri kaldırır. Sonraki `get()` yeni bir sekme id'siyle yeniden katılır, bu yüzden diğer sekmeler kısa süre bir
sekmenin kapanıp yenisinin açıldığını görür. Başlatma ve kapatma `window:start` ve `window:dispose` olarak bildirilir.

## Dönüş değeri

`{ name: "window", get(), alive(), configure(kısmi), config(), dispose() }`.

## Örnek

```ts
import { windowManager, appWindow } from "march/managers";

// Isolate two apps served from the same origin, and notice a closed tab sooner
windowManager.configure({ channel: "billing-app:window", heartbeat: 1000, ttl: 3000 });

console.log(windowManager.alive());   // false until appWindow() is called
appWindow().on("logout", () => location.reload());
console.log(windowManager.config().heartbeat); // 1000
```

## Sık yapılan hatalar

- Aynı kökende iki farklı uygulamanın varsayılan kanalı kullanması: sekmeleri birbirini sayar. Her birine bir kanal adı ver.
- `ttl`'yi `heartbeat`'ten küçük yapmak: canlı sekmeler ping'ler arasında düşer ve sayı titrer. `ttl`'yi yaklaşık üç
  kalp atışı ya da daha fazla tut.
- Uygulama çalışırken yapılandırmak: diğer tüm sekmeler bu sekmenin gidip geri geldiğini görür.
