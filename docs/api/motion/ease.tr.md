`ease(input)`, bir hız eğrisini tarif etmenin her yolunu tek bir **Ease** nesnesine çevirir. Easing, bir animasyonun
süresi boyunca ilerlemenin 0'dan 1'e nasıl gittiğini söyler: başta yavaş sonda hızlı, biraz taşan, yay gibi. Hareket
motoru `easing` aldığı her yerde önce `ease()` çağırır; böylece bir ad, bir CSS dizesi ve kendi fonksiyonunuz birbirinin
yerine geçer.

Dönen `Ease`, `(t) => number` biçiminde bir fonksiyondur (t ve sonuç 0..1; taşma aralığın dışına çıkabilir) ve iki ek
alanı vardır: aynı eğrinin CSS easing dizesi olan `css` (yalnız JavaScript çalıştırabiliyorsa `null`) ve yaylar için
doğal süreyi ms olarak veren `duration`.

## Ne zaman kullanılır

- Eğriyi kendiniz hesaplamak istediğinizde, örneğin bir yay boyunca nokta yerleştirmek ya da canvas'a değer vermek için:
  `ease("out")(0.5)`.
- Kullanıcısından `easing` alan bir bileşen yazıyor ve tek bir çözülmüş nesne istiyorsanız.
- Bir easing'in yerel çalışıp çalışamayacağını öğrenmek için: `ease(x).css !== null`.
- Yalnızca bir öğeyi canlandırıyorsanız aynı değeri doğrudan `animate(el, frames, { easing })` içine verin; `ease`
  çağırmanız gerekmez.
- Herkesin kullanacağı kendi adlı eğriniz için: `defineEasing()` (sonra `ease("benim")` onu bulur).

## Nasıl çalışır

Girdi şu sırayla çözülür:

1. `Ease` olduğu gibi döner; düz fonksiyon `css: null` olan bir Ease olur (yalnız JS yolunda çalışır).
2. Kayıt defterindeki bir ad. Adlar temanın CSS belirteçleriyle aynıdır: `"out"`, `"--m-ease-out"` ve
   `"var(--m-ease-out)"` aynı eğridir. Yerleşikler: `linear`, `in`, `out`, `in-out`, `back`, `expo`, `ease`,
   `ease-in`, `ease-out`, `ease-in-out`, `easeOutQuart`, `spring`, `spring-soft`, `spring-snappy`, `spring-wobbly`,
   `bounce`, `elastic` ve eski camelCase takma adlar (`easeOutCubic`, `easeOutExpo`, `easeOutBack`, …). Kayıt defterini
   `easingNames()` listeler.
3. CSS benzeri bir dize: `cubic-bezier(x1,y1,x2,y2)`, `steps(4, end)`, `step-start`, `step-end`, `linear(0, .5, 1)` ve
   iki March biçimi: `spring(stiffness, damping, mass, velocity)` ile `bounce(count, decay)`.

Yaylar ve sekmeler CSS `linear()` eğrisine örneklenir, böylece yine yerel çalışabilir; `linear()` olmayan tarayıcıda
motor yakın bir cubic-bezier'e düşer. Hiçbiri uymazsa `fallback` (varsayılan `"out"`) kullanılır; boş ya da eksik girdi
de fallback verir. Sonuçlar ada göre önbelleğe alınır.

## Parametreler

- `input` (`string | function | Ease | null | undefined`): çözülecek easing.
- `fallback` (`EaseInput`, varsayılan `"out"`): `input` boşsa ya da anlaşılmazsa kullanılır. Fallback'in kendisi de
  bilinmiyorsa `linear` döner.

## Dönüş değeri

Bir `Ease`: çağrılabilir, `.css` alanı var, yaylarda `.duration` da var.

## Örnek

```ts
import { ease, animate } from "march/motion";

const out = ease("out");
console.log(out(0.5).toFixed(2)); // progress is ahead of time: fast start, soft landing
console.log(out.css);             // "cubic-bezier(.33,1,.68,1)"

const spring = ease("spring(300, 20)");
console.log(spring.duration);        // the natural length of this spring in ms
console.log(ease((t) => t * t).css); // null: a plain function cannot run natively

// The same values work anywhere an easing is accepted
animate(document.querySelector(".card")!, { transform: ["scale(.9)", "none"] }, { easing: "spring-snappy" });
```

## Sık yapılan hatalar

- Bilinmeyen adın hata fırlatmasını beklemek: sessizce fallback'e çözülür. Bir eğri "hiçbir şey yapmıyorsa"
  `easingNames()` ile kontrol edin.
- Özel fonksiyon verip ana iş parçacığı dışında çalışmasını beklemek: fonksiyonlar (`css: null`) JS yolunu zorlar.
- `ease("spring")`'in kendi `duration` değeri olduğunu unutmak; `animate()`'e verdiğiniz süre onun önüne geçer.
