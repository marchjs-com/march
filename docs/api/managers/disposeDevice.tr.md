`disposeDevice()` cihaz yöneticisini kapatır. Cihaz yöneticisi makinenin neler yapabildiğini (ağ kalitesi, pil, bellek,
desteklenen özellikler) bildirir. `disposeDevice()` tarayıcı dinleyicilerini kaldırır ve örneği unutur. Bir şey döndürmez.

## Ne zaman kullanılır

- Test temizliği; özellikle bir test `navigator.connection` ya da `getBattery`'yi taklit edip sonraki testin bunu
  görmemesi gerektiğinde.
- `lowMemory` ya da `lowCores` değerini değiştirmek: **configureDevice** senin yerine yapar.
- Uzun yaşayan bir sayfada gömülü uygulamayı sonlandırmak.

## Nasıl çalışır

`navigator.connection`'daki `change` dinleyicisini, çözünürlük (`devicePixelRatio`) medya sorgusu dinleyicisini ve pilin
`levelchange` / `chargingchange` dinleyicilerini kaldırır, `supports(...)`'ın kullandığı özellik önbelleğini temizler.
Sonraki `device()` çağrısı her şeyi yeniden okuyan yeni bir örnek başlatır; eski örnekten önbelleğe aldığın değerler
(`network()`, `pixelRatio()`) güncellenmeyi bırakır, yeni erişiciler çalışır. `battery()` yalnızca okunduğunda yeniden
dinlemeye başlar.

## Örnek

```ts
import { device, disposeDevice } from "march/managers";

// a test fakes a slow connection
Object.defineProperty(navigator, "connection", { value: { effectiveType: "2g" }, configurable: true });
console.log(device().slowNetwork());   // true

delete (navigator as any).connection;
disposeDevice();                       // the new instance re-reads the browser

console.log(device().slowNetwork());   // false
```

## Sık yapılan hatalar

- Dispose boyunca `const d = device()` tutmak: eski değerleri saklar. `device()`'ı kullandığın yerde çağır.
- Görünür bir şeyi temizlemesini beklemek: yalnızca dinleyicileri ayırır.
