`presenceManager`, varlık yöneticisinin yaşam döngüsü tutamacıdır; `presence()`'ın arkasındaki nesnedir. Kullanıcının
durumunu ve diğer kişileri okumak için `presence()` kullan; seçenekleri incelemek, çalışıp çalışmadığına bakmak ya da
kapatmak için bu tutamacı. Varlığı başlatmak boşta ve pencere yöneticilerini de başlatır; bu yüzden bir testte o işi
durdurmanın yolu onu kapatmaktır.

## Ne zaman kullanılır

- Durumu okumak: `presence()`.
- Seçenek ayarlamak: `configurePresence({ report, heartbeat, shareTabs })`; bu, `presenceManager.configure(...)`'tır.
- Kontrol etmek ya da durdurmak: `alive()`, `config()`, `dispose()`.

## Üyeler

- `name`: `"presence"`; olaylarının önekidir (`presence:change`, `presence:peer`).
- `get()`: ilk çağrıda oluşturulan örnek (çevrimiçi/çevrimdışı dinleyicileri o anda eklenir). Tepkiseldir: bağlamalar
  yeniden yapılandırılmış örneği izler.
- `alive()`: örnek var mı.
- `config()`: `report` (durumu ve `{ tab, since }`'i alan fonksiyon, varsayılan `null`), `heartbeat` (tekrarlı raporlar
  arası ms, varsayılan 30 000, `0` = yalnızca değişimde), `shareTabs` (varsayılan `true`).
- `configure(partial)`: seçenekleri birleştirir, canlı örneği kapatır (kişiler ve sekme durumları kaybolur) ve sonraki
  `get()`'in yenisini kurmasını sağlar.
- `dispose()`: etkileri, sekme mesajlarını, heartbeat zamanlayıcısını ve çevrimiçi/çevrimdışı dinleyicilerini durdurur.

## Örnek

```ts
import { presenceManager, configurePresence, presence } from "march/managers";

configurePresence({ report: (state, info) => api.post("/presence", { state, ...info }), heartbeat: 0 });

presence();                              // starts presence (and idle, window)
console.log(presenceManager.alive());    // true
console.log(presenceManager.config().heartbeat); // 0

presenceManager.dispose();               // e.g. on sign-out
```

## Sık yapılan hatalar

- Kişiler izlenirken yeniden yapılandırmak: düşerler; seçenekleri başlangıçta bir kez ayarla.
- `dispose()`'un boşta yöneticisini de durdurmasını beklemek: yalnızca varlığın başlattığı şeyleri bırakır; `idle()` kendi
  yaşam döngüsünü sürdürür.
