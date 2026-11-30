`DEFAULT_CROP`, bir `ImageCropper`'ın başlangıç `CropState`'idir: yakınlaştırma yok, döndürme yok, ayna yok; görsel,
görünümün her kenarda %84'ünü kaplayan serbest (sabit oranı olmayan) bir çerçevenin altında ortalı. `value` vermediğinde
`ImageCropper`'ın kullandığı değerdir; Sıfırla düğmesi de (seçili oranı koruyarak) buna döner.

## Yapı

| Alan | Değer | Anlamı |
|---|---|---|
| `zoom` | `1` | 1, çerçeveyi kaplayan en küçük ölçektir |
| `rotate` | `0` | derece, herhangi bir değer |
| `flip` | `false` | yatay aynalanmış |
| `x`, `y` | `0` | görsel merkezinin çerçeve merkezinden kayması, çerçeve genişliği / yüksekliği cinsinden |
| `aspect` | `null` | çerçevenin genişlik / yükseklik oranı; `null` serbest |
| `w`, `h` | `0.84` | çerçevenin görünümün payı olarak boyutu |

## Ne zaman kullanılır

- Kendi durumunu başlatmak için: kare bir avatar kırpması için `{ ...DEFAULT_CROP, aspect: 1 }`.
- Bir kırpmayı kaydedip geri yüklemek için: durum nesnesini sakla (düz JSON'dur) ve `value` olarak geri ver.
- Özel bir Sıfırla yazmak için: `{ ...DEFAULT_CROP, aspect: current.aspect }`.

## Örnek

```tsx
import { ImageCropper, DEFAULT_CROP } from "march/ui";

export function AvatarCrop(props: { src: string }) {
  // A square crop that starts zoomed in a little
  let $crop = { ...DEFAULT_CROP, aspect: 1, zoom: 1.5 };
  return <ImageCropper src={props.src} bind:value={$crop} aspects={false} />;
}
```

## Sık yapılan hatalar

- `DEFAULT_CROP`'un kendisini değiştirmek: paylaşılır. Her zaman yeni bir nesneye yay (spread).
- Durumu sunucuya gönderip piksel değerleri beklemek: `x` ve `y` çerçevenin kesirleridir ve yalnız aynı görsel ve aynı
  çerçeve boyutuyla anlamlıdır. Kırpılmış pikselleri almak için `cropper.toBlob()` ya da `cropToCanvas` kullan.
