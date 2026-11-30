Depolama yöneticisi, veriyi tutmak için dört yer üzerinde tek bir API sunar: `localStorage`, `sessionStorage`, düz bellek
ve IndexedDB. Her değer JSON olarak, anahtar öneki, isteğe bağlı bir son kullanma süresi ve bir veri sürümüyle kaydedilir;
böylece saklanan verinin biçimini sonradan değiştirebilirsin, cihazında eski biçim duran kullanıcılar da bozulmaz.
`storage()` yöneticinin merkezini (hub) döndürür, ilk çağrıda oluşturur.

## Ne zaman kullanılır

- Ziyaretler arasında bir şey hatırlatmak istiyorsun: tercihler, taslak, ömürlü bir token, sunucu verisinin önbelleği.
- Küçük değerler (`local`, `session`) ve büyük değerler (`idb`) için tek bir kod yolu istiyorsun.
- Bir bileşenin düzenlediği ve arayüzün izlediği tek bir değer için `get`/`set` ile uğraşma, `persisted()` kullan (bu
  yöneticiye dayanan bir sinyal).
- Kullanıcının yazma işlemleri sunucuya sonra ulaşacaksa `sync()`, önbellekli sunucu okumaları için `net` kullan.

## Nasıl çalışır

`storage()` dört alanlı bir hub döndürür: `local`, `session`, `memory` (bir Map, yeniden yüklemede kaybolur) ve `idb`.
Her alanın aynı asenkron API'si vardır (`get`, `set`, `remove`, `keys`, `clear`). `local`, `session` ve `memory` ayrıca
eşzamanlı ikizlere sahiptir (`getSync`, `setSync`, `removeSync`, `keysSync`); IndexedDB yalnız asenkron olabilir.
`hub.area("local")`, `hub.local` ile aynıdır; alan adı bir değişkenden geldiğinde işe yarar.

Saklanan her değer `{ v: sürüm, d: veri, e?: bitiş }` olarak sarılır ve anahtara ayarlı `prefix` (varsayılan `"m."`)
eklenir. Okurken süresi dolmuş değer silinir ve yedek değer döner; eski sürümde kaydedilmiş değer `migrations` içinden
sürüm sürüm geçirilir ve geri yazılır.

Depolama asla hata fırlatmaz. Tarayıcı depoyu engellerse (gizli mod, kota dolu, kum havuzlu iframe) alan o oturum için
belleğe geçer, yönetici bir `error` olayı bildirir ve `hub.persistent(alan)` `false` olur. IndexedDB yoksa `idb` de aynı
şekilde belleğe düşer. `undefined` yazmak anahtarı siler.

Olaylar `managers` kanalına `storage:set`, `storage:remove`, `storage:clear`, `storage:expire`, `storage:migrate`,
`storage:external` ve `storage:error` konularıyla gider; `onManager("storage:*", fn)` ile dinlenir.

## Dönüş değeri

`StorageHub`:

- `local`, `session`, `memory`: eşzamanlı + asenkron alanlar. `idb`: yalnız asenkron.
- `area(ad)`: alanı adıyla verir.
- `migrate(area = "local")`: o alandaki tüm değerleri hemen güncel sürüme çıkarır, kaç değerin taşındığıyla çözülür
  (normalde bu, okuma sırasında değer değer tembel olarak olur).
- `persistent(area)`: alan gerçek tarayıcı deposuna dayanıyorsa `true`.
- `onExternal(fn)`: başka bir sekme uygulamanın bir `localStorage` anahtarını değiştirdiğinde anahtar (önek çıkarılmış)
  ve yeni değerle çağrılır (silindiyse `undefined`). `off` döndürür; bileşen içinde bileşenle birlikte kaldırılır.
- `dispose()`: dinleyiciyi kaldırır. Normalde `disposeStorage()` kullan.

`set(anahtar, değer, { ttl })` içindeki `ttl` milisaniye ya da `"30s"`, `"5m"`, `"1h"`, `"1d"` olarak verilir.

## Örnek

```ts
import { storage, configureStorage } from "march/managers";

// Do this once, before the first storage() call: configure() restarts a live manager.
configureStorage({
  prefix: "notes.",
  version: 2,
  // version 2 added the "dense" setting; lift old values when they are read
  migrations: { 2: (value, key) => (key === "prefs" ? { ...(value as object), dense: false } : value) },
});

const s = storage();
s.local.setSync("prefs", { theme: "dark", dense: true });
const prefs = s.local.getSync<{ theme: string }>("prefs", { theme: "light" });

s.session.setSync("otp-sent", true, { ttl: "5m" }); // gone after five minutes
await s.idb.set("draft:42", { title: "Hi", body: "big text" }); // large data goes to IndexedDB
const draft = await s.idb.get("draft:42");

const off = s.onExternal((key) => console.log("changed in another tab:", key));
```

## Sık yapılan hatalar

- `configureStorage`'ı ilk `storage()` çağrısından sonra çağırmak çalışır ama yöneticiyi yeniden başlatır: eski hub'a
  tutunan referanslar artık yeni örneği izlemez, bu yüzden erken ayarla.
- IndexedDB'yi `Sync` yöntemiyle okumak: `idb`'nin eşzamanlı API'si yoktur; `await s.idb.get(...)` kullan.
- Fonksiyon, DOM düğümü ya da sınıf örneği saklamak: değerler JSON'dan geçer, düz veri olarak geri gelir.
- `sessionStorage` ya da `idb` için `onExternal` beklemek: tarayıcının `storage` olayını yalnız `localStorage` tetikler.
- Gizli bilgiyi depoda tutmak: buradaki her şey sayfadaki tüm betikler tarafından okunabilir.
