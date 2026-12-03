`lyricCardImage(spec, options?)`, bir şarkı sözü kartı çizer ve indirmeye, yüklemeye ya da paylaşmaya hazır bir görüntü `Blob`'u olarak döndürür. `LyricCard`'ın İndir ve Paylaş düğmelerinin çağırdığı budur. Ekran görüntüsü kitaplığı yoktur: kart, sayfanın kendi yazı tipleriyle bir tuvale çizilir.

## Ne zaman kullanılır

- Kendi arayüzünüzde "Görüntü olarak paylaş" düğmesi.
- Toplu kart görüntüsü üretmek (bir podcast'in her alıntısı için bir tane).
- Kartı sayfada göstermek için `LyricCard` bileşenini kullanın; onun `toImage()` işlevi, içeriğine bağlanmış aynı işlevdir.

## Parametreler

- `spec`: bir `LyricCardSpec`; yalnız `cover` ayrıca sizin için yüklenen (`crossOrigin="anonymous"` ile) bir adres metni de olabilir. `lines`, `palette` ve `layout` zorunludur.
- `options.type`: `"image/png"` (varsayılan), `"image/jpeg"` ya da `"image/webp"`.
- `options.scale`: `1`, kısa kenarda 1080 pikseldir (varsayılan 1; en az 0,1).
- `options.quality`: 0 ile 1 arası JPEG / WebP kalitesi.

## Dönüş değeri

Bir `Promise<Blob>`. Önce sayfanın yazı tiplerini bekler. Kapak tuvali kirletmeden çizilemiyorsa (başka köken, CORS yok) kart kapaksız yeniden çizilir; böylece dışa aktarım yine çalışır. 2B tuval yoksa ya da tuval görüntü vermezse reddedilir.

## Örnek

```tsx
import { lyricCardImage } from "march/player";

const blob = await lyricCardImage({
  lines: ["Every little thing", "is gonna be alright"],
  title: "Three Birds", artist: "Marley", layout: "story", cover: "/covers/three-birds.jpg",
  palette: { bg: "#2b3a1f", fg: "#f6f7ef", accent: "#c7e86b", muted: "#b9c3a6", onAccent: "#10190a", dark: true },
}, { type: "image/jpeg", scale: 0.5, quality: 0.9 });

const file = new File([blob], "card.jpg", { type: blob.type });
await navigator.share?.({ files: [file] });
```

## Sık yapılan hatalar

- Kapağın her siteden görünmesini beklemek: CORS başlığı olmayan başka kökenli kapak bilerek dışarıda bırakılır.
- PNG için `quality` ayarlamak: yalnız JPEG ve WebP'yi etkiler.
