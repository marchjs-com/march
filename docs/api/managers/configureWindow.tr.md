`configureWindow`, pencere yöneticisinin uygulamanın açık diğer sekmelerini nasıl bulacağını ayarlar. Yönetici
(`appWindow()`) bu sekmenin görünür ve odakta olup olmadığını, uygulamanın kaç sekmesinin açık olduğunu, hangisinin lider
olduğunu (en eskisi; yoklayıcı ya da soket gibi ortak işi çalıştırması gereken) söyler ve sekmelerin `BroadcastChannel`
üzerinden birbirine mesaj göndermesini sağlar. Varlık yöneticisi bunun üzerine kuruludur.

## Ne zaman kullanılır

- Aynı kökte iki farklı uygulama birbirinin sekmelerini görmemeliyse: her birine kendi `channel` adını verin.
- Kalp atışları fazla sık (ya da kapanan sekmeyi fark edemeyecek kadar yavaş) ise: `heartbeat` ve `ttl`.
- Varsayılanlarla `visible()` ya da `focused()` okumak için yapılandırma gerekmez.

## Nasıl çalışır

`configureWindow(config)` seçenekleri birleştirir ve çalışan yöneticiyi kapatır (kanal kapanır, diğer sekmelere bu
sekmenin ayrıldığı bildirilir); sonraki `appWindow()` çağrısı yeniden açar. Sekmeler "hello" ile kendini duyurur, sonra
her `heartbeat` ms'de bir "buradayım" gönderir. `ttl` ms boyunca hiçbir şey göndermeyen sekme `tabs()` listesinden
düşer; çöken ya da donan sekmeler böyle ele alınır. Lider, yaşayan en eski sekmedir; o kapanınca bir sonraki en eskisi
lider olur ve `leader()` değişir. Yeniden yapılandırılan sekme yeni bir rastgele `id` alır.

## Parametreler

- `config.channel` — `BroadcastChannel` adı; uygulama başına bir tane. Varsayılan `"march:window"`.
- `config.heartbeat` — "buradayım" mesajları arası ms. Varsayılan `2000`.
- `config.ttl` — sessizlikten sonra sekmenin gitmiş sayıldığı ms. Varsayılan `6000` (3 kalp atışı). `heartbeat`'ten
  büyük tutun.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { configureWindow, appWindow } from "march/managers";

configureWindow({ channel: "shop-app", heartbeat: 3000, ttl: 9000 });

const w = appWindow();
w.on("cart", (data) => cart.set(data as number)); // another tab changed the cart
w.broadcast("cart", 3);

// Only the leader tab polls the server
effect(() => { if (w.leader()) startPolling(); });
```

## Sık yapılan hatalar

- `heartbeat`'ten kısa bir `ttl`: sekmeler `tabs()` içinde belirip kaybolur.
- Ortak işi her sekmede çalıştırmak: `leader()` kullanın.
- `broadcast()`'in gönderen sekmeye de ulaşmasını beklemek: yalnız diğer sekmelere gider.
