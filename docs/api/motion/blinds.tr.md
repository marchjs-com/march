`blinds` jaluzi tarzında bir sayfa geçişidir: yeni sayfa, aynı anda açılan sekiz dikey şeritten görünür hale gelir; şeritler
birleşince sayfanın tamamı görünür. Çağıracağınız bir fonksiyon değil, router için hazır bir `PageVariant`'tır (bir ad ve
geçişin anahtar kareleri).

## Ne zaman kullanılır

Sayfa değişiminin bilinçli, sahnelenmiş bir açılış gibi hissettirmesini istediğinizde (portfolyo, tanıtım sitesi, sunum).
Sade ve sessiz bir geçiş için `pageTransitions()`'ın yerleşik `"fade"`, `"slide"` ya da `"scale"` türlerini kullanın. Aynı
ailedeki diğer açılış biçimleri: `circle`, `curtain`, `wipe`, `pixelDissolve`, `morphPage`.

## Nasıl çalışır

Bir varyantı kaydetmek, adını (`"blinds"`) bir rotanın `meta.transition` değeri olarak geçerli kılar. Gezinme sırasında
router varyanttan geçişin her iki tarafı için anahtar kareleri ister.

- İleri giderken yeni sayfa eskisinin üstünde durur ve `clip-path`'i "tüm şeritler kapalı" durumundan "tüm şeritler açık"
  durumuna animasyonlanır (sekiz şerit; `clipAt(p, { shape: "blinds", count: 8, vertical: true })`). Eski sayfa altında
  sabit kalır.
- Geri giderken eski sayfa aynı şekilde ters yönde kırpılır; döndüğünüz sayfa açığa çıkar.
- Her kare bir motor animasyonudur: küresel hız, "hepsini durdur" ve azaltılmış hareket uygulanır (azaltılmış harekette
  geçiş anlıktır). Süre ve easing rotanın `meta.transition` nesnesinden ya da `pageTransitions()` seçeneklerinden gelir.

## Örnek

```ts
import { pageTransitions, usePageTransitions, blinds } from "march/motion";

pageTransitions({ type: "fade" });   // the default for every route
usePageTransitions(blinds);          // register the variant by its name

// In your routes: this route opens with the blinds, and back reverses them
const routes = [
  { path: "/gallery", component: Gallery, meta: { transition: "blinds" } },
  { path: "/", component: Home },
];
```

## Sık yapılan hatalar

- `usePageTransitions(blinds)` çağırmayı unutmak: bilinmeyen bir `meta.transition` adı yok sayılır ve varsayılan
  kullanılır.
- Opak arka planı olmayan bir sayfada kullanmak: açılış bittikten sonra bile eski sayfa yenisinin arkasından görünür.
- Şerit sayısını ayarlayabileceğinizi sanmak: varyant 8'e sabittir; başka sayı için bir öğe üzerinde
  `clipReveal(el, { shape: "blinds", count: 12 })` kullanın.
