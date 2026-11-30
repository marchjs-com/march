`frameSize(state, vw, vh)`, kırpma çerçevesinin ekranda ne kadar büyük olduğunu hesaplar. Çerçeve, kırpma görünümünün
tam ortasında sabit duran bir dikdörtgendir; boyutu görünümün bir payı olarak (`state.w`, `state.h`, 0 ile 1 arası)
saklanır ve bir en-boy oranı seçilmişse (`state.aspect`) o oranı korumak için bir kenarı kısalır. `ImageCropper` bunu her
yerde kullanır (kaydırma sınırları, çıktı boyutu, çizim); kendi bindirmen ya da dışa aktarman için aynı piksel boyutunu
almak istediğinde kullan.

## Parametreler

- `state` — bir `CropState`; burada `w`, `h` ve `aspect` önemlidir.
- `vw`, `vh` — kırpma görünümünün piksel cinsinden genişliği ve yüksekliği.

## Dönüş değeri

Piksel cinsinden `[fw, fh]` çifti. Oran yoksa `[w * vw, h * vh]`'dir. `aspect` (genişlik / yükseklik) varsa çerçeve bu
kutunun içine sığdırılır: kutu fazla genişse genişlik `fh * aspect`'e, değilse yükseklik `fw / aspect`'e düşürülür.
Her kenar en az 16 px'tir; bu yüzden küçücük bir görünüm ya da küçük bir `w` sıfır boyutlu çerçeve üretmez.

## Örnek

```ts
import { DEFAULT_CROP, frameSize } from "march/ui";

// Free frame in a 600 x 400 view: 84% of each side
frameSize(DEFAULT_CROP, 600, 400); // [504, 336]

// 1:1 frame: the longer side shrinks to match the shorter one
frameSize({ ...DEFAULT_CROP, aspect: 1 }, 600, 400); // [336, 336]
```

## Sık yapılan hatalar

- Görünüm ölçülmeden önce kullanmak: `vw = vh = 0` iken 16 px alt sınırını alırsın. Önce ölç (ImageCropper görünüm
  boyutunu bekler).
- `aspect`'i yükseklik / genişlik sanmak: genişliğin yüksekliğe bölümüdür (16:9, `16 / 9`).
