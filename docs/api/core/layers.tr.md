`layers()`, **şu an açık olan katmanların** listesini döndürür: sayfanın üstünde çizilen diyaloglar, çekmeceler, açılır
pencereler, menüler, ipuçları, toast'lar ve diğer bindirmeler; yığının altından üstüne. Reaktif, salt okunur bir
görünümdür ve testler ile geliştirici araçları içindir ("bir diyalog açık mı?", katman denetçisi).

## Ne zaman kullanılır

- Bir test "tıklamadan sonra tam bir `dialog` katmanı açık" diye doğrular.
- Bir devtools paneli ya da hata ayıklama bindirmesi açık bindirmeleri listeler.
- Yığına bir etki içinde tepki vermek (`layers()` okuyan etki her açılış ve kapanışta yeniden çalışır).
- Bir katmanı kendin açmak ya da kapatmak için bir bileşen (`Dialog`, `Popover`, `<Portal layer="dialog">`) ya da
  `openLayer()` kullan. `layers()` yalnız okur.

## Nasıl çalışır

March'ta bindirmeler kendi `z-index`'ini seçmez. Hepsi **tek bir yığına** girer: en son açılan üsttedir ve `restack()` her
katmana yerini verir. Geri kalanın üstünde iki bant vardır: toast'lar ile efekt/sürükleme katmanları. *Kipli* (modal) bir katman
(`dialog`, `drawer`, `palette`, `lightbox`) açıkken sayfayı ve altındaki katmanları `inert` yapar (tıklanamaz,
odaklanamaz); kipsizler (`popover`, `menu`, `tooltip`) sayfayı etkileşimli bırakır.

`layers()` o yığının bir **kopyasını** döndürür: `{ kind, el }` dizisi, en alttaki ilk.

- `kind` — `"popover" | "menu" | "tooltip" | "dialog" | "drawer" | "palette" | "lightbox" | "toast" | "fx" | "drag"`'dan biri.
- `el` — katmanın sarmalayıcı öğesi (`div.m-layer`, `data-layer` türe ayarlı); sayfada (ya da bir `<OverlayScope>` içinde)
  bir `div.m-layers` kökünün içinde durur.

**Reaktiftir**: bir etki ya da bağlama içinde okumak açılma/kapanma değişikliklerine abone eder; çünkü her değişimde bir
sayaç sinyali artırılır. Dönen diziyi değiştirmek yığını etkilemez.

## Dönüş değeri

`readonly { kind: LayerKind; el: HTMLElement }[]`, alttan üste.

## Örnek

```tsx
import { layers, effect } from "march";

// a tiny "layer inspector": re-runs whenever a layer opens or closes
effect(() => {
  const open = layers().map((l) => l.kind);
  console.log("open layers:", open.join(" > ") || "none");
});

// in a test
test("opens a confirm dialog", () => {
  click(deleteButton);
  const top = layers().at(-1);
  expect(top?.kind).toBe("dialog");
});
```

## Sık yapılan hatalar

- Diziyi canlı sanmak: bu bir anlık görüntüdür; `layers()`'ı yeniden çağır ya da bir etki içinde oku.
- Bir katmanı kapatmak için `el`'i kullanmak: sahibi üzerinden kapat (bileşenin açık prop'u ya da `openLayer`'ın döndürdüğü
  fonksiyon).
- Portal olmayan satır içi içeriğin listelenmesini beklemek: yalnız bir katmandaki içerik (`<Portal layer>`, diyaloglar,
  menüler…) listelenir.
