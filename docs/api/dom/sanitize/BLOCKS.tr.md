`BLOCKS`, temizleyicinin blok düzeyinde saydığı etiket adlarının kümesidir: kendi satırında duran öğeler (paragraflar,
başlıklar, listeler, alıntılar, kod blokları, tablolar, bölümler); satır içi metin ve vurgunun karşıtı. `normalizeBlocks`
neyin `<p>` içine sarılacağına, neyin korunacağına karar verirken bunu kullanır. İç bir sabittir; kuralları paylaşan
editörler aynı listeyi kullanabilsin diye dışa açılmıştır.

## Ne zaman kullanılır

- `normalizeBlocks` ile neyin blok sayıldığı konusunda uyuşması gereken editör kodu yazıyorsan (örneğin yapıştırılan bir
  düğümün blok düzeyinde olup olmadığını denetlemek için).
- Sıradan uygulama kodunda gerekmez; `normalizeBlocks(root)`'un kendisini kullan.

## Nasıl çalışır

Küçük harfli adların `Set<string>` kümesi: `p`, `h1`–`h6`, `blockquote`, `ul`, `ol`, `pre`, `hr`, `div`, `li`, `table`,
`section`, `article`, `header`, `footer`, `figure`. `BLOCKS.has(el.tagName.toLowerCase())` ile sına.

Kümede olmak, öğenin `normalizeBlocks`'tan değişmeden çıkacağı anlamına gelmez: `div`, `section`, `article`, `header`,
`footer`, `figure` ve `table` düzleştirilir (yerine çocukları işlenir) ve başıboş bir `li` bir `ul` içine sarılır.
`h5` / `h6`, zengin metin şeması onları `h4`'e çevirse de yapıştırılan içerikte bulunabildiği için kümededir. Kümede
olmayan her şey (metin, `strong`, `a`, `code`, `span`, `br`…) satır içidir ve paragraflarda toplanır.

## Örnek

```ts
import { BLOCKS, parseHtml } from "march/dom/sanitize";

const isBlock = (n: Node): boolean => n.nodeType === 1 && BLOCKS.has((n as Element).tagName.toLowerCase());

const frag = parseHtml("<h2>Title</h2>text <b>bold</b>");
Array.from(frag.childNodes).map(isBlock); // [true, false, false]
```

## Sık yapılan hatalar

- Kümeyi değiştirmek: sayfadaki her temizleyici tarafından paylaşılır. Kendi varyantın için kopyala (`new Set(BLOCKS)`).
- Büyük harfli `tagName` ile karşılaştırmak: adlar küçük harflidir.
