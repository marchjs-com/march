`configurePresence`, varlık yöneticisinin "bu kullanıcı burada mı?" bilgisini sunucunuza ve diğer sekmelere nasıl
bildireceğini ayarlar. Yönetici (`presence()`) üç kaynağı tek duruma birleştirir: boşta yöneticisi, pencere yöneticisi
(sekme görünür mü) ve ağ. Durum `"active"` (uygulamada çalışıyor), `"idle"` (bir süredir girdi yok), `"away"` (sekme
gizli) ya da `"offline"` olur. Birden çok sekme açıkken `overall()` aralarından en "mevcut" olanıdır.

## Ne zaman kullanılır

- Kimin çevrimiçi olduğunu gösteriyorsanız (sohbet, ortak belge): durumu `report` ile soketinize gönderin.
- 30 saniyelik varsayılan `heartbeat`'i değiştirmek ya da tekrarlayan raporu kapatmak için.
- Sekmelerin birbirine durumunu söylemesini istemiyorsanız: `shareTabs: false`.
- Durumu okumak (`presence().state()`) için yapılandırma gerekmez.

## Nasıl çalışır

`configurePresence(config)` seçenekleri birleştirir ve çalışan yöneticiyi kapatır (zamanlayıcılar ve dinleyiciler
kalkar, eşler unutulur); sonraki `presence()` çağrısı yenisini başlatır, bu da boşta ve pencere yöneticilerini başlatır.
Durum şu sırayla hesaplanır: çevrimiçi değilse `"offline"`, değilse sekme gizliyse `"away"`, değilse boşta ise
`"idle"`, değilse `"active"`. `report(state, { tab, since })` başlangıçta bir kez, `overall()` her değiştiğinde ve
`report` varsa her `heartbeat` ms'de `overall()` değeriyle çağrılır. `report` içinde atılan hatalar günlüğe yazılır,
yeniden atılmaz. Sunucudan aldığınız başkalarının durumu `setPeer(id, state, meta)` ile saklanır.

## Parametreler

- `config.report` — `(state, info: { tab: string; since: number }) => void` ya da `null` (varsayılan: hiçbir şey gönderilmez).
- `config.heartbeat` — hiçbir şey değişmezken tekrarlanan raporlar arası ms; `0` yalnız değişimde raporlar. Varsayılan
  `30000`. Yalnız `report` tanımlıysa çalışır.
- `config.shareTabs` — `true` (varsayılan): bu sekmenin durumu pencere yöneticisi üzerinden diğer sekmelere yayınlanır;
  `overall()` ve `tabs()` onları böyle bilir.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { configurePresence, presence } from "march/managers";

configurePresence({
  report: (state) => socket.send({ type: "presence", state }),
  heartbeat: 20_000,
});

socket.on("presence", (p) => presence().setPeer(p.userId, p.state, { name: p.name }));
const online = () => presence().peers().filter((p) => p.state === "active");
```

## Sık yapılan hatalar

- `report` verip kapanmış sekmeden rapor beklemek: sunucu, kalp atışının kesilmesini çevrimdışı saymalıdır.
- `overall()` demek isterken `state()` kullanmak: `state()` yalnız bu sekmedir.
