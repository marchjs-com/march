`drawLyricCard(ctx, spec, width, height)`, bir 2B tuval bağlamına şarkı sözü kartı çizer: kapak paletinden gradyan, alıntı işareti, karta sığdırılmış şarkı satırları, başlık ve sanatçıyla küçük bir kapak, film greni ve isteğe bağlı bir marka satırı. `LyricCard`'ın dışa aktarımı ve `lyricCardImage()` bunu kullanır; kendi tuvalinize çizmek için siz de çağırabilirsiniz.

## Ne zaman kullanılır

- Özel bir dışa aktarım (başka bir görüntü türü, bir video karesi, ekran dışı bir tuval).
- Tek bir sayfaya birkaç kart çizmek.
- Düz bir Blob için tuvali ve yazı tiplerini sizin için hazırlayan `lyricCardImage()` çağırın.

## Parametreler

- `ctx`: bir `CanvasRenderingContext2D`. Tuvali `width` ve `height` boyutuna kendiniz getirin.
- `spec`: bir `LyricCardSpec`: `lines`, `palette` (bir `CoverPalette`: `bg`, `fg`, `accent`, `muted`, `onAccent`, `dark`), `layout` (`square`, `story` ya da `wide`) ve isteğe bağlı `title`, `artist`, `align` (`start` ya da `center`), `grain`, `gradient`, `quote` (açılış işareti, yok için `""`), `brand`, `font` (CSS ailesi, varsayılan sayfanınki), `cover` (önceden yüklenmiş görüntü kaynağı) ve `rtl`.
- `width`, `height`: piksel olarak çizim boyutu; genelde `LYRIC_CARD_SIZES[layout]` çarpı bir ölçek.

## Dönüş değeri

Yok (çizer). Metin karta sığdırılır ve sarılır; gren tohumludur, aynı kart her seferinde aynı pikselleri verir. Kapak önceden yüklenmiş olmalı; CORS'suz başka kökenli görüntü tuvali kirletir ve sonradan okuma başarısız olur.

## Örnek

```tsx
import { LYRIC_CARD_SIZES, drawLyricCard } from "march/player";

const [w, h] = LYRIC_CARD_SIZES.square;
const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });

await document.fonts.ready;
drawLyricCard(canvas.getContext("2d")!, {
  lines: ["I walked the long way home", "just to hear it again"],
  title: "Long Way", artist: "The Band", layout: "square", brand: "my-app.com",
  palette: { bg: "#1f2430", fg: "#f4f5f7", accent: "#8ab4ff", muted: "#a9afbb", onAccent: "#0b1020", dark: true },
}, w, h);
```

## Sık yapılan hatalar

- `cover` olarak görüntü adresi vermek: yüklenmiş bir `CanvasImageSource` alır; adresleri yükleyen `lyricCardImage()`'dır.
- Yazı tipleri hazır olmadan çizmek: `document.fonts.ready` bekleyin, yoksa metin yedek yazı tipini kullanır.
