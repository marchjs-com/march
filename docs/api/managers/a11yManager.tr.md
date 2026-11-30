`a11yManager`, `a11y`'nin arkasındaki yaşam döngüsü tutamacıdır. March'ın yöneticileri (erişilebilirlik, duyuru,
önbellek, pano, yapılandırma, onay, komutlar…) aynı örüntüyü izler: uygulama başına tek örnek, ilk kullanımda tembel
oluşturulur, herkes paylaşır, genel bir yapılandırması vardır. `a11yManager`, erişilebilirlik tercihleri için bu örüntüyü
uygulayan nesnedir. Uygulama kodu çoğunlukla ona dokunmaz: tercihleri `a11y` ile okuyup yazar, seçenekleri
`configureA11y` ile verir.

## Ne zaman kullanılır

- Tercihleri okumak veya değiştirmek: yönetici değil, `a11y`.
- Açılışta seçenek vermek: `configureA11y({...})` (`a11yManager.configure`'ın kısayolu).
- Yöneticinin başlayıp başlamadığını sormak, çözülmüş yapılandırmasını okumak ya da bir testte veya geliştirici
  panelinde ham örneğe ulaşmak: `a11yManager`.

## Nasıl çalışır

Tutamacın üyeleri:

- `name`: `"accessibility"`; yönetici olaylarında kullanılan ad (`accessibility:start`, `accessibility:change`,
  `accessibility:dispose`).
- `get()`: örnek, gerekiyorsa şimdi oluşturulur. Örnek kendi reaktif kökünde yaratılır; yani onu ilk çağıran bileşene
  bağlı değildir. `get()` bir sürüm sinyalini de izler; bu yüzden onun üzerinden okuyan bir bağlama yeniden
  yapılandırılmış örneği takip eder.
- `alive()`: örnek varken `true`.
- `config()`: varsayılanlarla birleşmiş güncel yapılandırma (`defaults`, `storageKey` `"m.a11y"`, `storage`, `apply`).
- `configure(partial)`: seçenekleri birleştirir. Canlı bir örnek varsa kapatılır (`<html>` bayrakları kaldırılır,
  `storage` dinleyicisi çıkarılır); sonraki `get()` yeni seçeneklerle yenisini kurar.
- `dispose()`: örneği kapatır; bir sonraki kullanım yeniden başlatır.

## Örnek

```ts
import { a11yManager, configureA11y } from "march/managers";

// Start-up: keep preferences in memory only (for example in a kiosk) and don't touch <html>
configureA11y({ storage: null, apply: false });

console.log(a11yManager.alive());             // false: nothing has used it yet
a11yManager.get().prefs();                    // creates the instance
console.log(a11yManager.alive());             // true
console.log(a11yManager.config().storageKey); // "m.a11y"
```

## Sık yapılan hatalar

- `a11yManager.get()` sonucunu bir değişkende tutup araya `configure` girmesi: o örnek kapatılmıştır. `get()`'i yeniden
  çağırın ya da her zaman güncel örneğe ileten `a11y`'yi kullanın.
- `configure`'ın canlı sayfayı anında değiştirmesini beklemek. Önce kapatır; yeni örnek bir sonraki kullanımda
  oluşana kadar sayfa varsayılanlara döner.
