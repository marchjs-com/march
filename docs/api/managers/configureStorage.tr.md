`configureStorage`, March'ın depolama yöneticisinin anahtar önekini, veri sürümünü ve geçişlerini (migration) ayarlar.
Yönetici (`storage()`) `localStorage`, `sessionStorage`, bellek ve IndexedDB üzerinde tek bir API verir. Her değer bir
sürüm numarası ve isteğe bağlı son kullanma zamanıyla saklanır. Tarayıcı bir depoyu engeller ya da doldurursa yazılar
bellekte kalır ve istisna yerine bir hata olayı bildirilir. `persisted()` ile bayrak, kaydırma, oturum ve senkron
yöneticileri bunun üzerinden saklar.

## Ne zaman kullanılır

- Verinin biçimi değişti ve eski kayıtların yeni biçime yükseltilmesi gerekiyorsa: `version` değerini artırıp bir
  geçiş ekleyin.
- Aynı kökende (origin) birden çok uygulama çalışıyor ve ayrı anahtar alanları gerekiyorsa: `prefix`.
- IndexedDB veritabanının belirli bir adı olsun istiyorsanız: `dbName`.
- Varsayılanlarla okuyup yazmak için yapılandırma gerekmez.

## Nasıl çalışır

`configureStorage(config)` seçenekleri birleştirir ve çalışan yöneticiyi kapatır (sekmeler arası dinleyicisi kalkar);
sonraki `storage()` çağrısı yeni bir merkez kurar. Her saklanan değer `{ v: sürüm, d: veri, e?: bitiş }` olarak
sarılır. Eski sürümlü bir değer okunduğunda, onunla güncel sürüm arasındaki her sürümün geçişi sırayla çalışır, sonuç
geri yazılır ve döndürülür. Saklı veriye, okunana ya da `migrate()` çağırana kadar dokunulmaz.

## Parametreler

- `config.prefix` — her anahtarın önüne konur. Varsayılan `"m."`. Değiştirirseniz eski önekle saklanan değerler
  görünmez olur.
- `config.version` — güncel veri sürümü, tamsayı. Varsayılan `1`.
- `config.migrations` — `Record<number, (value, key) => unknown>`. `n` anahtarındaki fonksiyon, `n - 1` sürümünde
  saklanan değeri `n` sürümüne çevirir. Anahtarı da alır; böylece tek fonksiyon anahtarlara göre farklı davranabilir.
- `config.dbName` — IndexedDB veritabanının adı. Varsayılan: önek artı `"db"`, yani `"m.db"`.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { configureStorage, storage, persisted } from "march/managers";

configureStorage({
  prefix: "shop.",
  version: 2,
  migrations: {
    // v1 stored { dark: true }; v2 stores { theme: "dark" | "light" }
    2: (value, key) => (key === "prefs" ? { theme: value.dark ? "dark" : "light" } : value),
  },
});

storage().local.set("token", "abc", { ttl: "1h" }); // expires in one hour
const theme = persisted("theme", "light"); // a signal kept in localStorage and synced across tabs
```

## Sık yapılan hatalar

- Her adım için geçiş yazmadan `version` artırmak: değerler değişmeden geçer.
- Canlı uygulamada `prefix` değiştirmek: kullanıcılar kayıtlı verisini kaybetmiş görünür.
- `persisted()` sonrası yeniden yapılandırmak: eski sinyal eski merkezi tutar; `persisted` sinyallerini yapılandırmadan
  sonra oluşturun.
