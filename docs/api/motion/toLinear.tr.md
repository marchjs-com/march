`toLinear(fn, points)` herhangi bir yavaşlama işlevini CSS `linear()` metnine çevirir. İşlevini 0 ile 1 arasında eşit
aralıklı anlarda örnekler ve değerleri, tarayıcının ana iş parçacığı dışında kendi başına oynatabildiği tek bir uzun
`linear(...)` zamanlama işlevi olarak yazar. March yayları ve sekmeleri yerel yapmak için bunu kullanır; sen de kendi
özel eğrin için kullanabilirsin.

## Ne zaman kullanılır

- İşlev olarak yazılmış özel bir yavaşlama eğrin (sallanma, fizik eğrisi) var ve onu `Element.animate()`, CSS
  `transition-timing-function` ya da bir stil dosyası için CSS metni olarak istiyorsun.
- `css` özelliği bu işlevle üretilen `springEase()` / `bounceEase()` sonucunu görmek ya da saklamak istiyorsun.
- Yalnızca motor için adlandırılmış bir yavaşlama eğrisi istiyorsan: bunun yerine `defineEasing("ad", fn)` kullan. Orada
  düz bir işlev yalnızca JavaScript ile çalışır (`css` olmaz); yerel çalışsın istiyorsan `toLinear(fn)` metnini ver.

## Nasıl çalışır

İşlev, `t` için eşit aralıklı `points + 1` değerde çağrılır (0, 1/points, ..., 1). Her sonuç üç ondalığa yuvarlanır. Metin
kısa kalsın diye, komşuları arasındaki doğrunun bir örneği 0,002 içinde zaten tahmin ettiği durumda o örnek atılır; kalan
noktalar eğrinin gerçekten büküldüğü yerlerdir. Çıktı `linear(0, 0.31 8.3%, 0.78 16.7%, 1)` gibi görünür. İlk ve son
değer yüzdesiz yazılır.

Eğri, örnek sayısı kadar doğrudur: yumuşak bir eğri varsayılan 48 ile yeterlidir; çok hızlı salınan bir yay daha fazlasını
ister (`springEase` 64, `bounceEase` 80 kullanır). `linear()` çok eski tarayıcılarda anlaşılmaz; metni kendin kullanıyorsan
`supportsLinear()` ile denetle.

## Parametreler

- `fn` - ilerlemeyi `t` (0..1) yavaşlatılmış değere çeviren işlev. Aşma (overshoot) için 0'ın altına ya da 1'in üstüne
  çıkabilir.
- `points` - kaç dilim örnekleneceği. Varsayılan 48. Daha çok nokta eğriyi daha sıkı izler, metni uzatır.

## Dönüş değeri

`"linear(0, 0.24 4.2%, ..., 1)"` gibi bir metin.

## Örnek

```ts
import { toLinear } from "march/motion";

// A damped wobble: starts at 0, overshoots, and settles at 1.
const wobble = (t: number): number => 1 - Math.cos(t * 9 * Math.PI) * Math.exp(-5 * t);

const css = toLinear(wobble, 60);

document.querySelector<HTMLElement>(".badge")!.animate(
  [{ transform: "translateY(-30px)" }, { transform: "none" }],
  { duration: 700, easing: css },
);
```

## Sık yapılan hatalar

- Salınan bir eğri için çok az nokta kullanmak: sonuç köşeli görünür. `points` değerini artır.
- İşlevin 1'de bitmesi gerektiğini unutmak: 0,98'de biten bir eğri animasyonu biraz eksik bırakır.
- Milisaniye cinsinden zamana bağlı bir işlev vermek; `fn` 0..1 arası ilerleme alır.
