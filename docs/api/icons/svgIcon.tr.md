`svgIcon(def, cls?, label?)`, bir ikonu gösteren yeni bir `<svg>` elementi oluşturur ve döndürür. İkon almanın düz DOM
yoludur: bileşen yok, sinyal yok; ekleyebileceğin, yerleştirebileceğin ya da bir kütüphaneye verebileceğin bir element.
`<Icon>` aynı çizim kodunun üstüne kuruludur, bu yüzden sonuç birebir aynı görünür.

## Ne zaman kullanılır

- Emir kipli (imperative) DOM kodu yazıyorsun (ipucu balonu, tuval katmanı, element kabul eden üçüncü taraf bileşen):
  **svgIcon**.
- March JSX içinde prop değişince güncellenen `<Icon of={…} />` kullan.
- Elinde zaten `<svg>` var ve gösterdiğini değiştirmek istiyorsun: **paintIcon**.

## Nasıl çalışır

`document.createElementNS` ile bir `<svg>` oluşturur ve üstünde bir kez `paintIcon` çağırır: `viewBox 0 0 24 24`,
`class`, `data-icon`, `focusable="false"`, her şekil için bir çocuk, ikonun varsa `paint` kancası. Etiket yoksa element
`aria-hidden="true"` olur (süs); etiket varsa `role="img"` ve `aria-label` alır. Element reaktif değildir: ikon, boyut ya
da etiket sonradan değişecekse üstünde yeniden `paintIcon` çağır. Çizgi `currentColor` olduğundan renk, yerleştirdiğin
yerin CSS `color`'ından gelir; kalınlık `--m-icon-stroke`'u izler. DOM gerektirir (`document` kullanır); sunucuda ya da
worker'da kullanılamaz.

## Parametreler

- `def` — ikon (`IconDef`), örneğin `march/icons`'tan `users` ya da kendi `defineIcon(...)`'un.
- `cls` — class özniteliği; varsayılan `"m-svg"` (1rem). Başka boyut için sınıf ekle: `"m-svg m-svg-lg"` (`xs`, `sm`,
  `md`, `lg`, `xl`, `em`).
- `label` — erişilebilir ad. Verilmezse ikon süstür.

## Dönüş değeri

Henüz belgede olmayan yeni bir `SVGSVGElement`.

## Örnek

```ts
import { svgIcon, search, check } from "march/icons";

// plain DOM: build a labelled button with an icon, no framework involved
function makeSearchButton(onSearch: () => void): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.append(svgIcon(search, "m-svg m-svg-lg"), " Ara"); // decorative icon, the text names the button
  btn.addEventListener("click", onSearch);
  return btn;
}

// a meaningful standalone icon needs a label
const done = svgIcon(check, "m-svg m-svg-xl", "Tamamlandı");
document.body.append(makeSearchButton(() => console.log("search")), done);
```

## Sık yapılan hatalar

- Sinyalleri izlemesini beklemek: bir kez çizer. Canlı prop'lar için `<Icon>` kullan ya da `paintIcon` ile yeniden boya.
- Tek başına duran bir ikona `label` vermemek: ekran okuyucular atlar. Anlam taşıyorsa etiketle.
- `width`/`height` özniteliği verip CSS boyutunun kazanmasına şaşırmak: boyutu sınıfla ver.
