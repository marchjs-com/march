`placeStyle(position)`, bir ipucunun konum verisini (`cue.position`; WebVTT `line` / `position` / `align`, ASS demirleri ve TTML bölgelerinden gelir) altyazı kutusunu kaplamasının içine yerleştiren bir stil nesnesine çevirir. İpucunun konumu yoksa `null` döndürür; altyazı alt ya da üstteki normal akışta kalır.

## Ne zaman kullanılır

- Konumlu altyazıları kendiniz çiziyor ve `CaptionOverlay` ile aynı yerleşimi istiyorsanız.
- Bir altyazı dosyasının satırlarını nasıl yerleştirdiğini sınamak için.
- İzleyicinin `position: "top" | "bottom"` tercihi için değil: o ipucu verisi değil, bir ayardır.

## Parametreler

- `position`: bir `CuePosition` ya da `undefined`. Alanlar: `line` (üstten satır sayısı, eksi alttan, ya da yüzde metni), `position` (yatay yüzde), `size` (kutu genişliği yüzdesi, 5 ile 100 arasına sıkıştırılır), `align`, `anchor` (ASS sayı tuşları 1 ile 9) ve `vertical`.

## Dönüş değeri

Stil adlarından metinlere bir kayıt (`top`, `bottom`, `left`, `right`, `textAlign`, `width`, `transform`) ya da ipucunu hiçbir şey yerleştirmiyorsa (`line`, `position`, `size`, dikey yazım ya da varsayılan olmayan demir yok) `null`. `line` ve `position` yoksa demir ASS köşesini verir: 7 ile 9 üst, 4 ile 6 orta, 1 ile 3 alt; sütun sol, orta ya da sağı seçer. Sayısal `line`, `1.45em` satırlarla sayılır; `align` `start` ya da `end` değilse kutu `position` noktasında ortalanır.

## Örnek

```tsx
import { placeStyle } from "march/player";

placeStyle(undefined); // null: stays in the normal flow
placeStyle({ line: 2, position: 50, align: "center" }); // top: 2 rows, centred on 50%
placeStyle({ anchor: 8 }); // top centre (ASS numpad 8)

export const Box = (p: { cue: any; children: unknown }) => (
  <div style={{ position: "relative", aspectRatio: "16 / 9" }}>
    <span style={{ position: "absolute", ...placeStyle(p.cue.position) }}>{p.children}</span>
  </div>
);
```

## Sık yapılan hatalar

- Sonucu, göreli bir kutunun içinde `position: absolute` olmayan bir öğeye uygulamak: boşluklar orada anlamsızdır.
- Bütün ipucunu vermek: `cue.position` verin.
