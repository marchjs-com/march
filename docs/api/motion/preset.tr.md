`preset`, var olan adlandırılmış bir keyframe kümesine yeni bir ad ve farklı varsayılan zamanlama verir. Kareler (neyin
hareket ettiği) aynı kalır; yalnızca süre, yavaşlama eğrisi, gecikme, tekrar sayısı gibi değerler değişir. Yerleşik
animasyonların üstüne kendi sözlüğünüzü böyle kurarsınız: "modalIn", hızlı bir yayla `zoomIn` olabilir; "toastIn",
yavaşlatılmış `fadeUp` olabilir; `"modalIn"`'i oynatan her yer tutarlı kalır.

## Ne zaman kullanılır

- Aynı animasyonu aynı zamanlamayla birçok yerde kullanıyor ve tek bir ad istiyorsanız: **preset**.
- Yeni kareler gerekiyorsa (farklı hareket, yalnızca zamanlama değil): `keyframes(name, frames, defaults)` ile
  kaydedin.
- Tek seferlik animasyon: zamanlamayı doğrudan `animate(el, "zoomIn", { duration: 180 })` ile verin; preset gerekmez.

## Nasıl çalışır

`preset`, `{ name, use, defaults }` kaydını `keyframes()` ile aynı kayıt defterine yazar. Hiçbir şey kopyalanmaz: ad
oynatılınca motor `use` adlı keyframe'leri bulur ve preset'in zamanlamasını onların üstüne bindirir (`getKeyframes`).
`use` da bir preset ise zincir boyunca çözülür; `use` kayıtlı değilse ad hiçbir şeye çözülmez ve `animate`
`unknown keyframes` hatası verir. Yerleşik kareler (`zoomIn`, `fadeUp`, `pop` …) yalnızca `installPresets()`
çalıştıktan sonra vardır; kendi preset'lerinizi ondan sonra kaydedin.

Preset `keyframesCss()` ile CSS'e de aktarılır: temel keyframe'leri sizin zamanlamanızla kullanan bir
`.m-anim-<name>` sınıfı olur.

## Parametreler

- `name` — yeni ad. Var olan bir adı kaydetmek onu değiştirir.
- `use` — kareleri yeniden kullanılacak keyframe'in (ya da preset'in) adı.
- `defaults` — bir `Timing`: `duration` (ms), `delay`, `endDelay`, `easing` (ad, fonksiyon ya da yay), `iterations`
  (`Infinity` olabilir), `direction`, `fill`. Verilmeyenler `use`'dan gelir.

## Dönüş değeri

Yok (`void`). Adıyla oynatın.

## Örnek

```ts
import { installPresets, preset, animate } from "march/motion";

installPresets();
// the same frames as zoomIn, shorter and springier
preset("modalIn", "zoomIn", { duration: 180, easing: "spring" });
// fadeUp, but slow and with a delay, for onboarding steps
preset("stepIn", "fadeUp", { duration: 600, delay: 120 });

animate(dialogEl, "modalIn");
// a call-site option still wins over the preset's default
animate(stepEl, "stepIn", { delay: 0 });
```

## Sık yapılan hatalar

- `installPresets()`'tan önce preset kaydedip oynatmak: temel kareler yoktur, hata alırsınız.
- `preset`'in kareleri değiştireceğini sanmak: yalnızca zamanlamayı değiştirir.
- Yerleşik bir adı (`"pop"`) yeniden kullanmak: yerleşiği her yerde değiştirir.
