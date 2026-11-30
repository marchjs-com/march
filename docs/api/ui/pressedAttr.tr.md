`pressedAttr(pressed)`, bir `pressed` prop'unu `aria-pressed` özniteliğinin değerine çevirir. Aç/kapa düğmesi (kalın
açık / kapalı, "Satırları kaydır", sabitlenmiş durum) ekran okuyucuya açık olup olmadığını söylemelidir; bunu
`aria-pressed="true"` ya da `"false"` ile yapar. Sıradan bir düğmede ise hiç `aria-pressed` olmamalıdır; yoksa kapalı
bir aç/kapa düğmesi gibi duyurulur. `pressedAttr` tam olarak bu kuralı uygular: `true` → `"true"`, `false` →
`"false"`, `null` ya da `undefined` → `null` (`null` özniteliği kaldırır).

`Button` ve `IconButton`, `pressed` prop'ları için bunu kullanır. Bileşen yazarları için dışa açılmış iç bir yapı
taşıdır; uygulama kodunda Button'a ya da IconButton'a `pressed={$on}` ver.

## Parametreler

- `p` — bir boolean, `null`, `undefined` ya da bunlardan birini döndüren erişimci / sinyal. `val` ile okunur; fonksiyon
  ise çağrılır.

## Dönüş değeri

`"true"`, `"false"` ya da `null`. Bir özniteliğe bağlarken çağrıyı bir fonksiyona sar
(`() => pressedAttr(props.pressed)`); böylece sinyal değişince güncellenir.

## Örnek

```tsx
import { pressedAttr } from "march/ui";

// a custom toggle tile with the same aria-pressed rule as Button
function ToggleTile(props: { pressed?: boolean; label: string; onToggle: () => void }) {
  return <button type="button" class="tile" aria-pressed={() => pressedAttr(props.pressed)} on:click={props.onToggle}>
    {props.label}
  </button>;
}
```

## Sık yapılan hatalar

- Aç/kapa olmayan bir düğmeye `pressed={false}` yazmak: `false` yine `aria-pressed="false"` üretir. Düz düğmede prop'u
  hiç yazma.
- Düz kodda `h("button", { "aria-pressed": pressedAttr(on) })` sinyali bir kez okur. Yerine `() => pressedAttr(on)`
  ver (derlenmiş JSX böyle bir ifadeyi senin için canlı yapar).
