`transitionOutlet()`, sürmekte olan gezinmenin içeriğini değiştirdiği outlet'in DOM öğesini döndürür; böylece bir sayfa
geçişi sistemi ekranın hangi bölümünü canlandıracağını bilir. Üstündeki yerleşimler (üst çubuk, kenar çubuğu) yerinde
durur; yalnızca o outlet'in sayfası solar, kayar ya da biçim değiştirir. Tarayıcı dışında ya da ekranda böyle bir
outlet yoksa `null` döner.

## Ne zaman kullanılır

- **Uygulama kodunda: neredeyse hiç.** Sayfaları canlandırmak için `march/motion`'dan `pageTransitions()` kullan; o bunu
  senin yerine çağırır.
- Kendi sayfa animasyonunu (`setNavigationWrapper` ile) yazıyorsan ve değişmek üzere olan sayfayı tutan öğeyi bulman
  gerekiyorsa; örneğin View Transition için ona ad vermek.

## Nasıl çalışır

Yönlendiricinin her düzeyi `data-depth` özniteliği olan bir `div.m-outlet` çizer (en dıştaki için 0). Yönlendirici bir
gezinmeye karar verince gerçekten değişen en derin düzeyin derinliğini kaydeder. `transitionOutlet()` o derinliği
bakıp `document.querySelector('.m-outlet[data-depth="N"]')` sonucunu döndürür.

- Yalnızca tek bir yerleşimin içindeki sayfayı değiştiren gezinme, sayfayı tutan outlet'i verir.
- İki farklı yerleşim arasındaki gezinme, ilk farklı olan yerleşimin outlet'ini verir.
- Değer **en son** karara göre belirlenir; bu yüzden onu açılışta değil, `setNavigationWrapper`'a verdiğin fonksiyon
  içinde (yönlendirici ayarladıktan sonra) iste.
- Sayfa içeriği genellikle `transitionOutlet()?.firstElementChild` olur.

## Dönüş değeri

`Element | null`.

## Örnek

```ts
import { setNavigationWrapper, transitionOutlet } from "march/router";

setNavigationWrapper(async (apply) => {
  // the outlet that is about to change; the shell around it stays still
  const outlet = transitionOutlet();
  const out = outlet?.firstElementChild as HTMLElement | undefined;
  if (out) await out.animate({ opacity: [1, 0] }, { duration: 100 }).finished;
  apply();
  (transitionOutlet()?.firstElementChild as HTMLElement | undefined)?.animate({ opacity: [0, 1] }, { duration: 140 });
});
```

## Sık yapılan hatalar

- Dönen öğeyi önbelleğe almak: içindeki sayfa her gezinmede değişir; her seferinde yeniden iste.
- Bunun yerine tüm `#app` öğesini canlandırmak: yerleşimler de oynar.
- Yönlendirici yokken ya da ilk sayfadan önce sonuç beklemek.
