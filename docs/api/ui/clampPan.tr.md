`clampPan(state, iw, ih, fw, fh)`, görseli kırpma çerçevesinin altında tutar: bir `CropState` içindeki kaydırmayı alır
ve çerçevenin (yakınlaştırılmış, döndürülmüş) görselin tamamen içinde kaldığı en yakın kaydırmayı döndürür.
`ImageCropper` her sürüklemeden, tuş basışından, yakınlaştırmadan ve döndürmeden sonra bunu çağırır; böylece kişi
resmi sürükleyip boş alan açığa çıkaramaz. Aynı durum üzerine kendi kırpıcını kurarken kullan.

## Parametreler

- `state` — bir `CropState`: `x`, `y` (kaydırma), `zoom` ve `rotate` değerlerini verir (bkz. `DEFAULT_CROP`).
- `iw`, `ih` — görselin doğal boyutu, piksel.
- `fw`, `fh` — çerçevenin ekrandaki boyutu, piksel.

## Dönüş değeri

`[x, y]` çifti: düzeltilmiş kaydırma, **çerçeve birimiyle** (`x` için 1 = bir çerçeve genişliği, `y` için bir çerçeve
yüksekliği); `state.x` ve `state.y` ile aynı birim. Kaydırma zaten geçerliyse değişmeden döner. Bir eksende artan yer
yoksa (zoom 1 ve çerçeve tam sığıyor) o eksen 0 döner. İşlev `state`'i değiştirmez.

## Nasıl çalışır

Gerçek ölçek `coverScale(...) * state.zoom`'dur. Kaydırma görselin kendi eksenlerine döndürülür, her eksende fazla
görsel boyutunun yarısıyla (görsel eksi döndürülmüş çerçevenin ihtiyaç duyduğu alan) sınırlanır ve geri döndürülür. Bu
yüzden sınırlar yalnız 90° adımlarında değil her açıda tam kalır.

## Örnek

```ts
import { DEFAULT_CROP, clampPan } from "march/ui";

const state = { ...DEFAULT_CROP, zoom: 2, x: 5, y: 0 }; // dragged far to the right
const [x, y] = clampPan(state, 4000, 3000, 300, 300);
// x is now a small number: the frame rests against the image's edge instead of floating outside it
const next = { ...state, x, y };
```

## Sık yapılan hatalar

- Kaydırmayı piksel olarak vermek: `x` ve `y` çerçevenin kesirleridir.
- Yakınlaştırmayı da sınırlamasını beklemek: yalnız kaydırma düzeltilir; `ImageCropper` zoom'u `1`–`maxZoom` aralığına
  kendisi kısar.
- `iw` / `ih` için ekranda görünen boyutu kullanmak: doğal boyutu kullan.
