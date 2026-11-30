`springEase`, yay fiziğini herhangi bir animasyona verebileceğiniz bir yavaşlama eğrisine çevirir. `ease-out` gibi sabit
bir eğri yerine animasyonlanan değer sönümlü bir yayı izler: hedefe hızlanır, biraz aşar ve oturur; yay üstündeki gerçek
bir nesne gibi. Sonucun doğal bir süresi (o yayın durulması ne kadar sürer) ve tarayıcının yerel çalıştırabilmesi için
CSS `linear()` açıklaması vardır.

## Ne zaman kullanılır

- Bir `animate()` çağrısı, geçiş ya da zaman çizelgesi adımı yaylı hissettirmeli (içeri pop eden diyalog, yerine
  bırakılan kart): `easing: springEase({ stiffness, damping })`.
- Hazır yay yetiyorsa: `"spring"`, `"spring-soft"` (daha yumuşak, 120 / 14), `"spring-wobbly"` (daha zıplak, 180 / 9)
  adlı yavaşlamalar, bu ayarlarla `springEase`'tir.
- Bir sinyali yayla izleyen tepkisel değer: `spring()`. Yavaşlama üretmez; yayı canlı simüle eder.

## Nasıl çalışır

Fonksiyon yay denklemini tam olarak çözer (sönüm oranına göre az, kritik ya da aşırı sönümlü) ve bir `Ease` döndürür:
0..1 ilerlemeden konuma bir fonksiyon, iki ek özellikle. `duration`, doğal oturma süresidir (ms): bundan sonra yay
hedefin %0,1'i içinde kalır. `css`, WAAPI ve CSS için aynı eğriden örneklenmiş (64 nokta) bir `linear(...)`
dizesidir. Yavaşlamayı `duration` vermeden `animate`'e verirseniz motor `ease.duration`'ı kullanır; katı bir yay hızlı,
yumuşak bir yay uzun sürer; aynı eğriyi uzatmak ya da sıkıştırmak için kendi `duration`'ınızı verin. Eğri 1'in ötesine
geçebilir (aşma); bu yüzden aralığını aşamayan özelliklerde kullanmayın (`opacity` sabitlenir; `scale` ya da
`translate` aşmayı gösterir).

## Parametreler

İsteğe bağlı bir nesne:

- `stiffness` — varsayılan 170. Yüksek: daha hızlı, daha sıkı.
- `damping` — varsayılan 26. Düşük: daha çok zıplama; yüksek: daha az. `2 * sqrt(stiffness * mass)` civarında
  aşma olmaz.
- `mass` — varsayılan 1. Yüksek: daha ağır, tepkisi daha yavaş.
- `velocity` — saniyede mesafenin oranı olarak başlangıç hızı, varsayılan 0; "fırlatılmış" bir başlangıç verir (eğri
  hemen fırlatma yönünde hareket eder).

## Dönüş değeri

Bir `Ease`: çağrılabilir `(t) => number`; `.css` (bir `linear()` dizesi) ve `.duration` (ms) ile.

## Örnek

```ts
import { animate, springEase } from "march/motion";

// a springy, slightly wobbly pop-in; the duration comes from the spring itself
animate(dialogEl, [{ transform: "scale(.8)", opacity: 0 }, { transform: "none", opacity: 1 }], {
  easing: springEase({ stiffness: 220, damping: 14 }),
});

const soft = springEase({ stiffness: 120, damping: 14 });
console.log(soft.duration); // the natural settle time in ms
```

## Sık yapılan hatalar

- Zıplak bir yaya `duration: 200` verip tam zıplama beklemek: eğri 200 ms'ye sıkışır ve telaşlı görünür; doğal süre
  geçerli olsun.
- Sınırını aşamayan `opacity` ya da `filter` değerlerinde kullanmak: aşma kırpılır ya da tuhaf görünür.
- Özel JS yavaşlamalarında `css` olmasını beklemek: yalnızca bu ve yerleşik eğrilerde vardır.
