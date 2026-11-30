`pickMain(sources, input)`, verilen bir girdi için bir widget noktasının hangi sağlayıcısının ana parçayı çizeceğini
bulur. Widget noktası, farklı kodların doldurabildiği, arayüzde adı olan bir yerdir (örneğin "kod nasıl gösterilir");
`<Widget>` kazananı bu fonksiyonla seçip çağırır. Testler ve araçlar için dışa aktarılmıştır; uygulama kodu genelde
yalnızca `<Widget>` çizer.

## Ne zaman kullanılır

- Hiçbir şey çizmeden, sağlayıcının bir girdi için kazanıp kazanmadığını test etmek.
- "Bu içeriği X sağlayıcısı çiziyor" demek isteyen bir araç ya da denetçi.
- Widget'ı göstermek: **`<Widget sources={[point]} input={…} />`**; `pickMain`'i o kendisi çağırır.
- Sağlayıcı eklemek: `point.provide({ id, render, when, order })`; devralmak için daha yüksek `order` ver.

## Nasıl çalışır

Listelenen her noktanın her sağlayıcısına bakar ve yalnızca gövdeyi çizmeye hakkı olan adayları tutar:

1. Sağlayıcının `slot`'u `"main"` (varsayılan) olmalı; `"action"` sağlayıcılar araç çubuğu denetimi ekler, gövdeyi asla
   çizmez.
2. `when(input)`'u varsa bu girdi için true dönmeli (örneğin yalnız `lang: "tsx"` için).
3. Adaylar arasında en yüksek `order`'lı (varsayılan 0) kazanır; eşitlikte **en son kaydedilen** kazanır. Sonradan
   eklediğin sağlayıcının aynı `order`'daki yerleşik varsayılanın yerini bu yüzden almasıdır.

Hiçbiri uygun değilse `undefined` döner ve `<Widget>` hiçbir şey çizmez. Fonksiyon reaktif olan `providers()`'ı okur;
bir etki ya da türetilmiş değer içinde sağlayıcı eklenince ya da kaldırılınca yeniden çalışır.

## Parametreler

- `sources` — dikkate alınacak widget noktaları (`widgetPoint(...)` sonuçları). Hepsinin sağlayıcıları yarışır.
- `input` — `when` ve `render`'ın aldığı değer.

## Dönüş değeri

Kazanan `WidgetProvider` (`{ id, slot?, order?, when?, render }`) ya da `undefined`.

## Örnek

```tsx
import { widgetPoint, pickMain, Widget } from "march/ui";

type View = { text: string; format: "plain" | "markdown" };
const preview = widgetPoint<View>("note-preview", {
  defaults: [{ id: "plain", render: (v) => <pre>{v.text}</pre> }],
});
// a later provider that takes over only for Markdown notes
preview.provide({ id: "md", when: (v) => v.format === "markdown", render: (v) => <article>{v.text}</article> });

console.log(pickMain([preview], { text: "# Hi", format: "markdown" })?.id); // "md"
console.log(pickMain([preview], { text: "hi", format: "plain" })?.id);       // "plain"

function Note(props: { note: View }) {
  return <Widget sources={[preview]} input={props.note} />;
}
```

## Sık yapılan hatalar

- İlk kaydedilen sağlayıcının kazanmasını beklemek: eşit `order`'da sonuncusu kazanır.
- Bir sağlayıcıya `slot: "action"` verip gövdeyi çizmesini beklemek: eylemleri ana sağlayıcı `ctx.actions()` ile
  yerleştirir.
- Beklenmeyen girdide hata fırlatan bir `when`: koru; her seçimde her aday için çalışır.
