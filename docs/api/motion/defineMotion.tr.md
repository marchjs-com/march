`defineMotion(extension)` hareket motorunu tek çağrıda genişletir: adlandırılmış anahtar kareleri, easing'leri, hazır ayarları
(preset) ve hareket "karakterlerini" kaydedersiniz; bundan sonra bunları her yerde adıyla kullanabilirsiniz
(`animate(el, "dropIn")`, `easing: "snap"`, `motion.config({ character: "calm" })`). Bir tema, tasarım sistemi ya da uygulamanın
animasyonlarına her bileşende sayıları tekrarlamak yerine tutarlı bir sözlük kazandırma yoludur.

## Ne zaman kullanılır

- Bir markanın kendi hareket dili: anahtar kareleri, eğrileri ve zamanlama ayarları; başlangıçta yüklenen bir modülde bir kez
  tanımlanır: **defineMotion**.
- Yalnızca bir eğri: **defineEasing**. Yalnızca sayfa değişimi: **definePageTransition**. Yalnızca `transition:` için giriş ya da
  çıkış: **defineTransition**.
- Tek bir öğede tek seferlik animasyon: satır içi anahtar karelerle **animate**.

## Nasıl çalışır

`extension`, dört isteğe bağlı harita içeren bir nesnedir. Hepsi hemen şu sırayla kaydedilir: easing'ler, anahtar kareler, hazır
ayarlar, karakterler. Var olan bir ad değiştirilir.

- `easings`: `{ ad: EaseInput }`: CSS easing metni, `(t) => number` fonksiyonu ya da bir `Ease` (bkz. `defineEasing`).
- `keyframes`: `{ ad: frames }` ya da `{ ad: { frames, defaults } }`; `frames` anahtar kare dizisi veya özellik indeksli nesnedir,
  `defaults` anahtar kareler seçeneksiz adıyla oynatıldığında kullanılan zamanlamadır (`duration`, `easing`...).
- `presets`: `{ ad: { use: "keyframesAdı", ...timing } }`: var olan anahtar karelerin başka zamanlamayla kullanımı; örneğin
  `"zoomIn"`i bir yay ile kullanan daha hızlı bir `"modalIn"`.
- `characters`: `{ ad: { durationScale?, easing? } }`. Karakter tüm varsayılan süreleri ölçekler ve varsayılan easing'i
  değiştirebilir. Motorda `"calm"` (1.35x, `"in-out"`) ve `"lively"` (0.85x, `"spring-snappy"`) vardır; sizinkiler
  `motion.config({ character: "ad" })` için geçerli olur; temalar hislerini böyle seçer.

Adlar sayfa için küreseldir. `defineMotion`'ı bileşenler oynatmadan önce, başlangıçta bir kez çağırın.

## Örnek

```ts
import { animate, defineMotion, motion } from "march/motion";

defineMotion({
  easings: { snap: "cubic-bezier(.2, .9, .3, 1)" },
  keyframes: {
    dropIn: { frames: [{ opacity: 0, transform: "translateY(-16px)" }, { opacity: 1, transform: "none" }],
              defaults: { duration: 280, easing: "snap" } },
  },
  presets: { toastIn: { use: "dropIn", duration: 200, easing: "spring" } },
  characters: { brand: { durationScale: 0.9, easing: "snap" } },
});

// Use by name, with the defaults of the keyframes
animate(toastEl, "dropIn");
// Same keyframes, the preset's timing
animate(toastEl, "toastIn");
// Make the whole app use the brand character
motion.config({ character: "brand" });
```

## Sık yapılan hatalar

- `defineMotion` çalışmadan bir adı oynatmak: o zaman ad bilinmez; modülü başlangıçta yükleyin.
