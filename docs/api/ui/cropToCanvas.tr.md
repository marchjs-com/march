`cropToCanvas(img, state, view, opts?)`, kırpılmış sonucu bir tuvale çizer: görseli, kırpma durumunu ve ekrandaki
görünümün boyutunu alır ve kaydırma, yakınlaştırma, döndürme ve ayna uygulanmış hâliyle tam olarak çerçevenin içinde
kalanı boyar. `ImageCropper` bunu canlı önizleme ve `toCanvas()` / `toBlob()` için kullanır. `CropState`'i kendi
deponda tutup sonucu daha sonra (örneğin yüklemeden önce) üretmek istediğinde kendin çağır.

## Parametreler

- `img` — tuvalin çizebileceği her şey: yüklenmiş bir `<img>`, bir `ImageBitmap`, başka bir tuval. Doğal boyut
  `naturalWidth` / `naturalHeight`'tan (ya da `width` / `height`'tan; bilinmiyorsa 1) alınır. Görsel aynı kökenden,
  `data:` ya da `blob:` URL'si olmalı ya da CORS ile sunulmalıdır; kirlenmiş (tainted) tuval `toBlob` ile okunamaz.
- `state` — `CropState` (zoom, rotate, flip, x, y, aspect, w, h).
- `view` — durumun üretildiği ekrandaki kırpma görünümünün `{ width, height }` değeri. Çerçeve onun bir payı olduğu
  için aynı kırpmayı almak aynı görünüm boyutunu gerektirir.
- `opts.width` — piksel cinsinden çıktı genişliği. Varsayılan: çerçeve boyunca görselin kendi çözünürlüğü (yeniden
  örnekleme kaybı yok). 4096 ile sınırlıdır. Yükseklik çerçevenin oranını izler.
- `opts.canvas` — içine çizilecek mevcut bir tuval (yeniden boyutlandırılır); yoksa yeni bir `<canvas>` oluşturulur.

## Dönüş değeri

Tuval (`opts.canvas`'taki ya da yeni bir tane). Tarayıcı 2D bağlam vermezse tuval boyanmadan döner.

## Örnek

```tsx
import { ImageCropper, cropToCanvas } from "march/ui";

// Crop with the component, then render a 512 px wide copy of the same state later
async function exportAvatar(img: HTMLImageElement, state: CropState, view: { width: number; height: number }) {
  const canvas = cropToCanvas(img, state, view, { width: 512 });
  return new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.9));
}
```

## Sık yapılan hatalar

- `view` yerine görsel boyutunu vermek: o, durumun üretildiği kırpma alanının ekrandaki boyutudur.
- CORS olmadan başka kökenden görsel kullanmak: çizim çalışır ama `toBlob` / `toDataURL` güvenlik hatası fırlatır.
- Görsel yüklenmeden çağırmak: `naturalWidth` 0'dır, çıktı anlamsız olur. `load` olayını bekle.
- Çok büyük bir `width` istemek: çıktı 4096 px ile sınırlıdır.
