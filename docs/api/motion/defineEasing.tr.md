`defineEasing(name, definition)` bir easing eğrisini ada bağlar; böylece motorun easing aldığı her yerde `easing: "snap"` yazabilirsiniz:
`animate`, `timeline`, `clipReveal`, `defineMotion` hazır ayarları, bir `transition:`'ın `easing`'i. Easing, doğrusal zamanı (0'dan
1'e) hareketin biçimine çevirir: yavaş başlangıç, hızlı bitiş, aşım, sıçrama. Temalar ve uygulamalar kendi eğrilerini eklemek için
`defineEasing` kullanır.

## Ne zaman kullanılır

- Birçok yerde ada göre yeniden kullanmak ya da bir temanın değiştirmesine izin vermek istediğiniz eğri: **defineEasing**.
- Tek seferlik eğri: doğrudan `easing`'e verin (CSS metni, fonksiyon ya da `springEase()` / `bounceEase()` sonucu).
- Aynı anda birkaç şey (easing, anahtar kare, hazır ayar): `easings` için bunu çağıran **defineMotion**.

## Nasıl çalışır

`definition` şunlardan biri olabilir:

- bir **CSS easing metni**: `"cubic-bezier(.2,.9,.3,1)"`, `"steps(4, end)"`, `"linear(0, .5, 1)"`, `"spring(170, 26)"` (sertlik,
  sönümleme, kütle, hız) ya da `"bounce(3, .35)"`. Bunlar compositor'da yerel çalışabilir.
- 0..1 için bir **fonksiyon `(t) => number`**. Parametresini bildirmelidir. JavaScript yolunda çalışır (motor onu kendi saatinde
  örnekler); yani compositor tarafından sürülmez.
- `springEase()` ya da `bounceEase()` gibi bir **`Ease`** nesnesi; olduğu gibi kullanılır.
- Parametresiz bir **fabrika `() => Ease`**; ad ilk kullanıldığında çağrılır (`"spring"` böyle tanımlıdır).

Aynı adı yeniden kaydetmek onu her yerde değiştirir ve motorun önbelleğini temizler. Yerleşik adlar: `"in"`, `"out"`, `"in-out"`,
`"back"`, `"expo"`, `"linear"`, CSS anahtar sözcükleri (`"ease-in"`...), `"spring"`, `"spring-soft"`, `"spring-snappy"`,
`"spring-wobbly"`, `"bounce"` ve `"elastic"`. Bilinmeyen adlar `"out"`a (ya da verilen yedeğe) düşer.

## Parametreler

- `name` (string): `easing` içinde kullanılacak ad.
- `definition`: yukarıdaki dört biçimden biri.

## Örnek

```ts
import { animate, defineEasing, springEase } from "march/motion";

// A house curve from a CSS string
defineEasing("snap", "cubic-bezier(.2, .9, .3, 1)");
// A custom shape: fast start, slow middle, fast end (declares t)
defineEasing("squash", (t) => t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t));
// A spring with your own feel
defineEasing("brand-spring", springEase({ stiffness: 220, damping: 18 }));

animate(card, { transform: ["translateY(24px)", "none"] }, { easing: "snap", duration: 320 });
```

## Sık yapılan hatalar

- Parametresiz yazılmış bir fonksiyon (`() => 0.5`): uzunluğu 0 olduğu için bir `Ease` döndürmesi gereken fabrika sayılır.
- Fonksiyon easing'in compositor'da çalışmasını beklemek: yalnız CSS ile ifade edilebilen eğriler çalışır.
- Yerleşik bir adla (`"out"`) çakışan ad tanımlamak: uygulamanın tamamı için onu sessizce değiştirir.
