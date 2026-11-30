`installPresets()`, March'ın **hazır animasyonlarını** ada göre kaydeder; böylece `animate(el, "fadeUp")` ile
oynatabilir, zaman çizelgelerinde kullanabilir ve CSS olarak dışa aktarabilirsiniz. Çağırana kadar hiçbir şey
kaydedilmez; bunları kullanmayan uygulama ön ayar kodunu taşımaz.

## Ne zaman kullanılır

- Keyframe yazmadan yaygın efektler istiyorsanız: solma, kayma, yakınlaşma, pop, sallanma, nabız, dönme, süzülme.
- Bu adları yalnızca CSS kullanımı için `keyframesCss()`'e vermek istiyorsanız (`class="m-anim-fadeUp"`).
- Kendi animasyonlarınız için: `keyframes(ad, frames, timing)` ile kaydedin; yerleşiklerle karıştırabilirsiniz.

## Nasıl çalışır

Yerleşik `PRESETS` tablosunun her girdisi için `installPresets()`, `keyframes(name, frames, defaults)` çağırır. Hepsi
yalnızca `transform`, `opacity` ve `filter` kullanır; yani compositor'da çalışırlar. Her adı tanımına eşleyen bir nesne
döndürür; `animate()` bunu doğrudan da kabul eder (`animate(el, presets.pop)`). İki kez çağırmak aynı tanımları yeniden
kaydeder.

Yerleşikler, varsayılan süre ve easing ile:

- Girişler: `fadeIn` (220 ms), `fadeUp` / `fadeDown` (320 ms, `expo`), `slideInStart` / `slideInEnd` (360 ms; satır başından ve
  sonundan ±32 px: sağdan sola bir öğe aynasını oynatır), `zoomIn` (260 ms, `back`), `blurIn` (420 ms), `flipIn` (520 ms,
  `spring`), `bounceIn` (900 ms, `bounce`), `pop` (`spring-wobbly`, yayın kendi süresini kullanır).
- Çıkışlar: `fadeOut` (180 ms), `zoomOut` (200 ms).
- Dikkat çekenler: `shake` (480 ms), `wobble` (700 ms).
- Döngüler: `pulse`, `heartbeat`, `spin`, `float` (`iterations: Infinity`; `float` gidip gelir).

Her varsayılan çağrı başına geçersiz kılınabilir: `animate(el, "fadeUp", { duration: 600 })`.

## Dönüş değeri

`Record<PresetName, KeyframesDef>`: her ön ayarın tanımı, adıyla anahtarlı.

## Örnek

```tsx
import { installPresets, animate } from "march/motion";

installPresets(); // once at startup

function enter(el: Element) {
  // Plays "fadeUp" with its default timing, slightly slower
  animate(el, "fadeUp", { duration: 500 });
}

export function Card() {
  return <article use:enter>Hello</article>;
}
```

## Sık yapılan hatalar

- `installPresets()`'ten önce `animate(el, "fadeUp")` çağırmak: `motion: unknown keyframes "fadeUp"` hatası fırlatır.
- Döngülerin (`pulse`, `spin`) kendiliğinden durmasını beklemek: sonsuzdurlar; dönen playback'i iptal edin.
- `slideInStart`'ın sabit bir soldan kayma olmasını beklemek: satır başından girer, yani RTL'de sağdan gelir. Fiziksel bir
  yön için `listFrames("slide")` ya da kendi karelerinizi kullanın.
