`curtain`, sahne perdesi açılır gibi çalışan bir sayfa geçişidir: yeni sayfa dikey orta çizgiden dışa doğru açılır; iki yarı
kenarlara ulaşana kadar. Geri gidişte eski sayfa ortaya doğru kapanır. Çağıracağınız bir fonksiyon değil, router için hazır
bir `PageVariant`'tır.

## Ne zaman kullanılır

Sayfa değişiminin simetrik, tiyatral bir açılış gibi hissettirmesi gerektiğinde: tanıtım sayfasından ürün sayfasına,
açılış ekranından uygulamaya. Yön gözetmez (soldan-sağa ve sağdan-sola metinde aynıdır). Tek taraflı açılış için `wipe`,
işaretçiden başlayan bir şey için `circle` kullanın.

## Nasıl çalışır

- İleri: yeni sayfa eskisinin üstünde durur ve `clip-path`'i `inset(0% 50% 0% 50%)` (ortada sıfır genişlikte bir
  yarık) değerinden `inset(0% 0% 0% 0%)` (tüm sayfa) değerine animasyonlanır. Eski sayfa hareket etmez.
- Geri: eski sayfa yeni sayfanın üstünde ortaya doğru kırpılır ve altındakini açığa çıkarır.
- Her kare bir motor animasyonudur: küresel hız, "hepsini durdur" ve azaltılmış hareket uygulanır; azaltılmış harekette
  geçiş anlıktır.

## Örnek

```ts
import { pageTransitions, usePageTransitions, curtain } from "march/motion";

pageTransitions({ type: "fade", duration: 600, easing: "in-out" });
usePageTransitions(curtain);

const routes = [
  { path: "/", component: Splash },
  // Reveals the app page from the middle; back closes it again
  { path: "/app", component: App, meta: { transition: "curtain" } },
];
```

## Sık yapılan hatalar

- `usePageTransitions(curtain)` çağrısını atlamak; `"curtain"` adı bilinmez ve yok sayılır.
- Opak arka planı olmayan sayfalarda kullanıp eski sayfanın yenisinin arkasından görünmesine şaşırmak: sayfalara arka plan rengi verin.
- Aynı biçimi sayfa yerine tek bir öğede istiyorsanız `clipReveal(el, { shape: "curtain" })` kullanın.
