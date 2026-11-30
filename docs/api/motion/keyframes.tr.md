`keyframes(name, frames, defaults)`, **bir animasyonu bir kez tanımlar ve ona bir ad verir**. Ondan sonra motordaki
her şey onu adıyla oynatabilir: `animate(el, "wiggle")`, bir `timeline()` adımı, bir `transition` ya da
`keyframesCss()`'in ürettiği düz bir CSS sınıfı. Tanım birlikte tutulan iki şeydir: kareler (ne değişir) ve varsayılan
zamanlama (ne kadar sürer, hangi easing, kaç kez).

## Ne zaman kullanılır

- Birden çok yerde kullandığınız efekt: bir kez tanımlayın, adıyla oynatın.
- Tasarımcıların ya da başka modüllerin farklı bir zamanlamayla yeniden kullanabileceği hareket: `preset()` ile eşleyin.
- Tek seferlik animasyon: doğrudan `animate(el, frames, timing)` çağırın.
- Yerleşik küme (solma, kayma, pop, …): `installPresets()`.

## Nasıl çalışır

`keyframes`, `{ name, frames, defaults }` kaydını motorun kayıt defterine koyar ve aynı tanımı döndürür; `animate()` onu
doğrudan da kabul eder (adı atlayabilirsiniz). Aynı adı yeniden kaydetmek önceki tanımın yerini alır.

`frames`, `animate()`'in anladığı her biçimde olabilir:

- Özellik dizileri: `{ opacity: [0, 1], transform: ["translateY(16px)", "none"] }` (başlangıç, bitiş ya da istediğiniz
  kadar durak).
- İsteğe bağlı `offset` ve `easing` alan keyframe nesneleri listesi: `[{ opacity: 0 }, { offset: 0.6, opacity: 1 }, …]`.

`defaults` bir `Timing`'dir, hepsi isteğe bağlı: `duration` (ms; yaylar kendi süresini getirir), `delay`, `endDelay`,
`easing` (ad, CSS dizesi ya da fonksiyon), `iterations` (döngü için `Infinity`), `direction`, `fill`. O çağrı için
`animate()`'e verdiğiniz her şey varsayılanları geçersiz kılar. `transform`, `opacity` ve `filter` tercih edin:
compositor'da çalışırlar.

## Parametreler

- `name` (`string`): kaydedilecek ad; aynı zamanda `keyframesCss()` için sınıf sonekidir (`.m-anim-<ad>`).
- `frames` (`Frames`): yukarıdaki gibi, neyin canlandırılacağı.
- `defaults` (`Timing`, varsayılan `{}`): çağıran hiçbir şey vermezse kullanılan zamanlama.
- `mirror` (`string`, isteğe bağlı): sağdan sola bir öğenin yerine oynattığı karelerin adı (satır başından kayan bir
  animasyon, satır sonundan kayanı adlandırır). `animate()` bunu RTL öğelerde kullanır, `keyframesCss()` ise
  `.m-anim-<ad>:dir(rtl)` olarak yazar. `slideInStart` ile `slideInEnd` birbirinin aynasıdır.

## Dönüş değeri

`{ name, frames, defaults, mirror }` biçimindeki `KeyframesDef`.

## Örnek

```tsx
import { keyframes, animate } from "march/motion";

// Define once, at module level
const wiggle = keyframes(
  "wiggle",
  { transform: ["rotate(0deg)", "rotate(-6deg)", "rotate(6deg)", "rotate(0deg)"] },
  { duration: 400, easing: "out" },
);

export function Bell() {
  return (
    <button
      on:click={(e) => {
        // By name, with default timing
        animate(e.currentTarget, "wiggle");
        // Or the definition itself, with a one-off change
        animate(e.currentTarget, wiggle, { duration: 800 });
      }}
    >
      Ring
    </button>
  );
}
```

## Sık yapılan hatalar

- Karelerde `width`, `height` ya da `top` canlandırmak: çalışır ama ana iş parçacığında koşar. `transform` ve
  `opacity` kullanın.
- Aynı adı iki modülde kaydetmek: sonraki sessizce kazanır.
- `keyframes("x", …)`'in animasyonu oynatmasını beklemek: yalnızca kaydeder.
