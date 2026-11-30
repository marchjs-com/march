`isPicture(x)` bir resim nesnesini diğer her şeyden ayırır. Birçok March bileşeninde `cover`, `image` ya da `logo` gibi,
ya bir görseli tarif eden veriyi (`{ src, alt, width, height, … }`, bir `PictureSource`) ya da senin kurduğun hazır
bir düğümü kabul eden bir yuva vardır. Bileşen yuvayı çizmeden önce ikisinden hangisini aldığını bilmelidir: resim
nesnesi `Picture` ile çizilir, düğüm olduğu gibi eklenir. `isPicture` bu denetimdir; kendi bileşenlerin de aynı
"veri ya da düğüm" yuvasını aynı kuralla sunabilsin diye dışa açılmıştır.

## Parametreler

- `x` — herhangi bir değer: bir yuvanın içeriği, bir API alanı, `null`.

## Dönüş değeri

`x` null olmayan, DOM düğümü olmayan ve metin türünde `src` alanı bulunan bir nesneyse `true`; değilse `false`. Bir
TypeScript tür koruyucusudur: `if (isPicture(x))` içinde değerin türü `PictureSource` olur.

| Değer | Sonuç |
|---|---|
| `{ src: "/a.jpg", alt: "…" }` | `true` |
| `{ src: "/a.jpg" }` (`alt` yok) | `true` |
| bir `<img>` öğesi ya da herhangi bir düğüm | `false` |
| `"/a.jpg"` (düz metin) | `false` |
| `{ url: "/a.jpg" }`, `null`, `undefined` | `false` |

## Örnek

```tsx
import { Picture, isPicture, type PictureSource } from "march/ui";

// a slot that takes image data, a node, or a plain URL string
function Logo(props: { logo: PictureSource | Node | string; name: string }) {
  const l = props.logo;
  if (typeof l === "string") return <Picture src={l} alt={props.name} />;
  // data gets a default alt; a node is used as it is
  return isPicture(l) ? <Picture source={{ alt: props.name, ...l }} /> : l;
}
```

## Sık yapılan hatalar

- Adres metni verip `true` beklemek: metin bir resim nesnesi değildir. Onu sar (`{ src: url }`) ya da `src` olarak
  ver.
- Değeri okumadan denetlemek: erişimci bir işlevdir, önce çağır (`isPicture(props.cover)` getter'ı okur,
  `isPicture($cover)` sinyali okur).
