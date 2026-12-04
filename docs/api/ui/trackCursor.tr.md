`trackCursor(area, options)`, bir öğenin üzerindeki kendi işaretçini, `LiveCursors`'ın beklediği biçimde başkalarına
gönderebileceğin bir konum akışına çevirir: en çok her `throttle` milisaniyede bir, her zaman en son konumla biten ve
işaretçi alandan çıkınca `null` veren bir akış. Karşı taraftaki tıklama dalgaları için basışları da bildirir.

## Ne zaman kullanılır

- Uzaktaki imleçleri **LiveCursors** ile çiziyorsun ve seninkini göndermen gerekiyor: bunu senin yerine çağıran
  `onLocalMove` / `onLocalClick` prop'larını kullan, ya da alan LiveCursors kabı değilse kendin çağır.
- İşaretçi konumuna yalnızca yerelde ihtiyacın var (bir ipucu, bir üzerine gelme efekti): düz işaretçi olayları daha
  basittir.

## Nasıl çalışır

`area` üzerinde `pointermove`, `pointerleave` ve `pointerdown`'ı dinler. Her konum alanın kutusuna göre ölçülür:
`units: "ratio"` (varsayılan) ile x ve y 0 ile 1 arası kesirlerdir, böylece farklı ekran boyutlarındaki insanlar aynı
noktayı gösterir; `"px"` ile sol üstten piksellerdir. Hareketler kısılır: ilki hemen çıkar, sonraki `throttle` ms
geçene kadar bekler ve son konum asla kaybolmaz. Ayrılmak `null`'ı hemen gönderir.

## Parametreler

- `area` — işaretçinin içinde ölçüldüğü kutunun öğesi.
- `options.onMove(pos | null)` — konumları alır.
- `options.onClick(pos)` — alandaki bir basış (isteğe bağlı).
- `options.throttle` — konumlar arası ms (varsayılan 50: saniyede 20).
- `options.units` — `"ratio"` (varsayılan) ya da `"px"`.

## Dönüş değeri

Dinleyicileri kaldıran bir `stop()` işlevi. Onu çağıran bileşen kaldırıldığında da kendiliğinden çalışır.

## Örnek

```tsx
import { trackCursor } from "march/ui";

const stop = trackCursor(boardEl, {
  onMove: (pos) => room.send({ type: "cursor", pos }),
  onClick: (pos) => room.send({ type: "click", pos }),
  throttle: 40,
});
```

## Sık yapılan hatalar

- Başka pencere boyutlarındaki insanlara px konumları göndermek: oran birimlerini koru.
- `null`'ı unutmak: karşı taraf sen ayrılınca imlecini gizlemeli; geldiği gibi ilet.
