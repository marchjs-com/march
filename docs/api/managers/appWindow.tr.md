`appWindow()`, uygulamanın "bu tarayıcı sekmesi ve aynı uygulamanın diğer tüm sekmeleri" görünümüdür. Sekmenin görünür
ve odakta olup olmadığını, uygulamanızın kaç sekmesinin açık olduğunu ve hangisinin **lider** olduğunu söyler; ayrıca
sekmelerin birbirine mesaj göndermesini sağlar. Klasik kullanım ortak iştir: üç sekme açıksa sunucuyu yoklama ya da
websocket'i tutma işini yalnız lider yapmalı; lider kapanınca bir sonraki en eski sekme kendiliğinden devralır.

## Ne zaman kullanılır

- Sekme gizliyken yoklamayı, videoyu ya da animasyonu durdurmak: `visible()`.
- Bir işi tüm sekmeler arasında tek sefer çalıştırmak (yoklayıcı, soket, senkron işi): yalnız `leader()` doğruyken yapın.
- Diğer sekmelere bir değişikliği bildirmek: çıkış, sepet güncellemesi, "tema değişti": `broadcast` ve `on`.
- "Bu uygulama 2 başka sekmede açık" göstermek: `count()`.
- Aynı sekmedeki bileşenler arası iletişim için değil: sinyal ya da `channels` kullanın; bu, sekmeler içindir.

## Nasıl çalışır

Her sekme rastgele bir `id` ve bir başlangıç zamanı alır. Sekmeler tek bir `BroadcastChannel` üzerinden konuşur (ad
`channel`, varsayılan `"march:window"`): yeni sekme merhaba der, her sekme her `heartbeat` ms'de (varsayılan 2000) "buradayım"
yollar ve sayfa kalıcı olarak gizlenirken (`pagehide`) veda eder. `ttl` ms'den (varsayılan 6000, üç atım) uzun süre sessiz
kalan sekme unutulur; çöken ya da donan sekmeler böylece listeden düşer. **Lider en eski sekmedir** (eşitlikte id'ye göre).

Üyeler, aksi belirtilmedikçe reaktiftir:

- `id`: bu sekmenin kimliği (sabit).
- `visible()` / `focused()`: `visibilitychange`, `focus` ve `blur` olaylarından.
- `tabs()`: bu sekme dahil tüm açık sekmeler, eskiden yeniye: `{ id, since, visible, focused, self }`.
- `count()`: sekme sayısı; `leader()`: bu sekme ilk mi.
- `broadcast(type, data?)`: **diğer** sekmelere gönderir (bu sekmeye değil). `data` yapısal olarak klonlanabilir olmalı.
- `on(type, fn)`: o türdeki mesajlar için `fn(data, fromTabId)`; `off` döndürür. Bileşen içinde dinleyici bileşenle
  birlikte kaldırılır.

Yönetici kanalındaki olaylar: `window:visible`, `window:hidden`, `window:focus`, `window:blur`, `window:tabs`
(`{ count }`), `window:leader` (`{ leader }`), `window:message` (`{ type, from }`). `BroadcastChannel` yoksa (eski
tarayıcılar) sekme yalnızdır ve her zaman liderdir.

## Örnek

```tsx
import { effect, onCleanup } from "march";
import { appWindow } from "march/managers";

const w = appWindow();

// Only the leader tab polls; when it closes, the next oldest takes over
effect(() => {
  if (!w.leader()) return;
  const timer = setInterval(() => refreshNotifications(), 15000);
  onCleanup(() => clearInterval(timer));   // runs before each re-run and on stop
});

// All tabs: react when another tab signs out
w.on("signed-out", () => location.assign("/login"));
export const signOut = () => { w.broadcast("signed-out"); location.assign("/login"); };

export function TabBadge() {
  return <small>{() => (w.count() > 1 ? `${w.count()} sekmede açık` : "")}{() => (w.visible() ? "" : " (gizli)")}</small>;
}
```

## Sık yapılan hatalar

- `broadcast`'in göndereni de kapsamasını beklemek: yalnız diğer sekmelere gider. Yerel işlemi kendiniz yapın.
- `leader()`'ı bir `effect` dışında tek sefer okumak: sekmeler açılıp kapandıkça değişebilir. `effect` içinde okuyun.
- İşlev ya da DOM düğümü göndermek: yalnız yapısal olarak klonlanabilir veri geçer.
- Farklı köken ya da tarayıcıdaki sekmeler birbirini görmez (BroadcastChannel köken ve tarayıcı profili başınadır).
