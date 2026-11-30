`supportsLinear()` tek bir soruyu yanıtlar: bu tarayıcı CSS `linear()` yavaşlama işlevini çalıştırabilir mi? Yaylar ve
sekmeler basit eğriler olmadığı için March onları tarayıcının yerel olarak (ana iş parçacığı dışında, Web Animations API ile)
oynatabildiği uzun `linear(0, 0.2, 0.6, ...)` listelerine çevirir. Eski tarayıcılar `linear()` bilmez; bu işlev hangi
durumda olduğunu söyler.

## Ne zaman kullanılır

Çoğu zaman gerekmez; motor bunu senin yerine çağırır: yavaşlama eğrisi `linear()` ise ve tarayıcı desteklemiyorsa motor
yakın bir `cubic-bezier()` koyar, böylece animasyon JavaScript'e düşmek yerine yerel çalışmaya devam eder. Kendin
yalnızca, yay ya da sekme `Ease`'inin `css` metnini elle yazdığın CSS veya `Element.animate()` kodunda kullanıyorsan ve
kendi yedeğini seçmek istiyorsan çağır.

## Nasıl çalışır

İlk çağrı tarayıcıya `CSS.supports("animation-timing-function", "linear(0, 1)")` ile sorar ve yanıtı saklar; sonraki
çağrılar bedavadır. Hiç `CSS` nesnesi yoksa (sunucuda çizim, bazı test ortamları) yanıt `false` olur.

## Parametreler

Yok.

## Dönüş değeri

`linear()` çalışıyorsa `true`, çalışmıyorsa `false`.

## Örnek

```ts
import { springEase, supportsLinear } from "march/motion";

const bouncy = springEase({ stiffness: 260, damping: 14 });

// bouncy.css is a long linear(...) string. Use it natively only where it is understood.
const el = document.querySelector<HTMLElement>(".card")!;
el.animate(
  [{ transform: "scale(.8)" }, { transform: "scale(1)" }],
  { duration: 500, easing: supportsLinear() ? bouncy.css! : "cubic-bezier(.34, 1.56, .64, 1)" },
);
```

## Sık yapılan hatalar

- Bir yayın `ease.css` değerini denetlemeden doğrudan `Element.animate()` içine vermek: `linear()` bilmeyen tarayıcıda
  yavaşlama yok sayılır ve animasyon düz çizgiyle oynar. Yedeği zaten seçen `march/motion`'daki `animate()`'i tercih et.
- Sayfa açıkken sonucun değişmesini beklemek; yanıt bir kez belirlenir.
