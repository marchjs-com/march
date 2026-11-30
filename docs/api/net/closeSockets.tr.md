`closeSockets()`, `socket(url)`'in oluşturduğu tüm yönetilen soketleri kapatır ve unutur. Canlı bağlantıların bitmesi
gerektiğinde çağır: kullanıcı çıkış yaptı, uygulama hesap değiştirdi ya da bir test bitti ve açık bağlantı bırakmamalı.

## Ne zaman kullanılır

- Çıkış: canlı bağlantılar eski kullanıcının kimliğini ya da aboneliklerini taşıyordu; bırak (bekleyen HTTP istekleri için de
  `net.abortAll()` çağır).
- Test sonu (`afterEach(closeSockets)`): bir testin soketleri sonrakine sızmasın.
- Normal sayfa gezintisinde gerekmez: soketler modülde tüm oturum boyunca yaşar ve paylaşılır; birini kapatmak bir sonraki
  `socket(url)` çağrısının yeni bir bağlantı kurmasına yol açar.

## Ne yapar

Kayıt defterindeki her sokette `close()` çağırır: bekleyen istekler iptal hatasıyla reddedilir, yeniden bağlanma
zamanlayıcıları ve nabız (heartbeat) durur, durum `"closed"` olur; paylaşılan soketlerde Web Lock ve BroadcastChannel serbest
bırakılır. Ardından kayıt defterini boşaltır; böylece sonrasında `socket(url)` yeni bir `ManagedSocket` kurar. Argüman almaz
ve bir şey döndürmez. `new ManagedSocket(...)` ile kendin oluşturduğun soketler kayıt defterinde değildir; onları kendi
`close()`'larıyla kapat.

## Örnek

```ts
import { socket, closeSockets, net } from "march/net";

const live = socket<{ topic: string; data: unknown }>("ws:/live");
live.subscribe("notifications", (m) => showToast(m.data));

export async function signOut() {
  net.abortAll();        // cancel in-flight HTTP requests
  closeSockets();        // drop every live connection and subscription
  await session.clear();
  location.assign("/login");
}

// vitest
afterEach(() => closeSockets());
```

## Sık yapılan hatalar

- `closeSockets()`'tan sonra eski `ManagedSocket` nesnesini tutmak: kalıcı olarak kapanmıştır; `socket(url)`'yi yeniden çağır.
- `SseTransport` akışlarını da kapatmasını beklemek: yalnız kayıt defterindeki WebSocket soketleri kapanır. Akışı
  `subscribe`'ın döndürdüğü fonksiyonla ya da sahibin temizliğiyle durdur.
