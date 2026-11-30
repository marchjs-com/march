`setNavigationWrapper(fn)`, bir gezinme sırasında sayfa değişiminin **ne zaman** yapılacağını bir modülün eline verir.
Yönlendirici her şeyi hazırlar (sayfayı yükler, koruyucuları çalıştırır); sonra sayfayı hemen değiştirmek yerine asıl
değişimi `apply` olarak senin fonksiyonuna verir. Fonksiyonun `apply()`'ı hemen, bir animasyondan sonra ya da bir View
Transition içinde çalıştırabilir. `march/motion` sayfa animasyonları için bunu kullanır; `null` sarmalayıcıyı kaldırır.

## Ne zaman kullanılır

- **Uygulama kodunda: neredeyse hiç.** Sayfa geçişlerini canlandırmak için `march/motion`'dan `pageTransitions()` çağır;
  bu, sarmalayıcıyı senin yerine kurar ve azaltılmış hareketi ve View Transition'ları halleder.
- Kendi geçiş sistemini yazıyorsan ve DOM değişmeden hemen önce ve sonra kod çalıştırman gerekiyorsa.

## Nasıl çalışır

Aynı anda tek sarmalayıcı olur; yeni çağrı eskisini değiştirir. Hedef rota yüklenip koruyucular izin verdikten sonra
yönlendirici değişimi bir `apply` fonksiyonu olarak kurar (konumu, geçerli eşleşmeyi ve sayfa ağacını tek toplu
güncellemede ayarlar) ve şöyle ilerler:

- Sarmalayıcı varsa **ve** bu ilk sayfa değilse **ve** sayfa yalnızca parametreleri değişen bir `keep: true` sayfası
  değilse `fn(apply, { pop })` çağrısını bekler. `pop`, hareket geri/ileri düğmelerinden geldiyse `true` olur.
- Aksi halde sarmalayıcıya hiç uğramadan doğrudan `apply()` çağırır.

Sarmalayıcı, yeni sayfanın görünmesi gereken anda `apply()` çağırmalıdır; çağırmazsa gezinme hiç bitmez. Bir promise
döndürebilir; yönlendirici kaydırmayı geri yüklemeden önce onu bekler. Bu arada daha yeni bir gezinme başladıysa eskisi
yönlendiricinin kendi sıra denetimiyle düşer, ama sarmalayıcın artık güncel olmayan bir değişimi uygulamaktan
kaçınmalıdır (`march/motion` bunu denetler).

## Parametreler

- `fn` — `(apply: () => void, o: { pop: boolean }) => void | Promise<void>`; kaldırmak için `null`.

## Örnek

```ts
import { setNavigationWrapper } from "march/router";

// fade the page out, swap, fade in (a View Transition does this natively)
setNavigationWrapper(async (apply, { pop }) => {
  const app = document.getElementById("app")!;
  if (!pop) await app.animate({ opacity: [1, 0] }, { duration: 120 }).finished;
  apply();
  app.animate({ opacity: [0, 1] }, { duration: 120 });
});
```

## Sık yapılan hatalar

- `apply()` çağırmayı unutmak: sayfa hiç değişmez.
- `apply()`'ı iki kez çağırmak.
- `pageTransitions()` ile birlikte kurmak: yalnızca sonuncusu geçerli olur.
- `apply()`'dan önce uzun iş yapmak: kişi boş bir gezinmede bekler.
