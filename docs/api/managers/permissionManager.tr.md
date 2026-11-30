`permissionManager`, izin yöneticisinin yaşam döngüsü tutamacıdır; `permissions()`'ın arkasındaki nesnedir. Durumları
okumak ve kullanıcıdan izin istemek için `permissions()` kullan; yöneticiyi incelemek ya da sıfırlamak için bu tutamacı.
Çoğu uygulama ona yalnızca testlerde ya da oturum kapatırken dokunur.

## Ne zaman kullanılır

- İzinleri okumak ve istemek için: `permissions()`.
- Seçenek ayarlamak için: `configurePermissions({ consent, requesters })`; bu, `permissionManager.configure(...)`'tır.
- Yöneticiyi kontrol etmek, incelemek ya da durdurmak için: `alive()`, `config()`, `dispose()`.

## Üyeler

- `name`: `"permission"`; olaylarının önekidir (`permission:change`, `permission:request`, `permission:result`).
- `get()`: ilk çağrıda oluşturulan örnek; ondan okuyan bağlamalar yeniden yapılandırılmış örneği izler.
- `alive()`: örnek var mı.
- `config()`: güncel seçenekler.
  - `consent`: bir izin adından, izin istenmeden önce verilmiş olması gereken onay kategorisine harita (varsayılan `{}`:
    yok). Örnek: `{ geolocation: "preferences" }`.
  - `requesters`: bir izin adından, bir istek akışını değiştiren ya da ekleyen kendi `() => Promise<PermissionState>`
    fonksiyonuna harita (varsayılan `{}`).
- `configure(partial)`: seçenekleri birleştirir (haritalar anahtar anahtar değil bütün olarak değişir), canlı örneği
  kapatır; sonraki `get()` yenisini kurar. Önbellekteki durumlar unutulur ve yeniden sorgulanır.
- `dispose()`: tarayıcının izin durum nesnelerini izlemeyi bırakır.

## Örnek

```ts
import { permissionManager, configurePermissions, permissions } from "march/managers";

// Your own flow for a permission the manager does not know, e.g. a native bridge.
configurePermissions({
  requesters: { "bluetooth": async () => ((await myBridge.askBluetooth()) ? "granted" : "denied") },
});

console.log(permissionManager.config().requesters.bluetooth !== undefined); // true
console.log(permissionManager.alive());                                     // false until first use
permissions().state("camera");
console.log(permissionManager.alive());                                     // true
```

## Sık yapılan hatalar

- `configurePermissions`'ı farklı `consent` haritalarıyla iki kez çağırıp birleşmesini beklemek: ikinci harita birincinin
  yerini alır.
- `permissions()`'ı yeniden yapılandırma boyunca bir değişkende tutmak: yeniden oku.
