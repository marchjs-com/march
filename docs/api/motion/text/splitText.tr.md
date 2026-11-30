`splitText(el, by?)` bir elementin metnini ayrı parçalara (karakter, kelime ya da satır) böler; her biri kendi
`<span>`'ındadır, böylece tek tek canlandırılabilir. Her metin efektinin dayandığı temeldir ve bölünmüşken metni
erişilebilir tutar.

## Ne zaman kullanılır

- Hiçbir yerleşik efektin vermediği özel bir harf ya da kelime animasyonu istiyorsanız: **splitText**, sonra
  `parts`'ı `element.animate(...)` ya da hareket motoruyla canlandırın.
- Yalnızca hazır bir efekt gerekiyorsa (`rise`, `typewriter`, ...): o efekti çağırın; bölmeyi ve geri almayı o yapar.

## Parametreler

- `el` - metni bölünecek element. Çocukları `revert()`'e kadar değiştirilir.
- `by` - `"char"` (varsayılan), `"word"` ya da `"line"`. Harfleri birleşen yazılarda (Arapça, Süryanice, Moğolca,
  Hint yazıları ...) harfleri ayırmak şekillenmeyi bozacağından `"char"`, `"word"`'e düşer; kullanılan birim sonucun
  `by` alanındadır.

## Dönüş değeri

Bir `SplitText` nesnesi:

- `el` - element. `text` - tam metni.
- `by` - gerçekten kullanılan birim.
- `parts` - okuma sırasındaki parçalar; her birinde indeksini tutan `--i` özel özelliği vardır.
- `visual` - parçaları tutan `aria-hidden` sarmalayıcı.
- `revert()` - özgün çocuk düğümleri geri koyar.

## Nasıl çalışır

Elemente iki çocuk eklenir: metnin görsel olarak gizli bir kopyası (`m-tx-sr` sınıfı; ekran okuyucular okur, arama
bulur) ve parçaları taşıyan `aria-hidden` sarmalayıcı `m-tx`; yardımcı teknoloji "M e r h a b a" diye okumaz.
Karakterler grapheme kümeleridir (`Intl.Segmenter`); "İ", "ğ", bayraklar ve aile emojileri bütün kalır. Kelimeler
içinde bölünmeyen `inline-block` span'lara sarılır. İç içe işaretleme (`<b>`, `<a>`) karakter ve kelimede parçaların
çevresinde korunur. Satırlar, kelimelerin üst kenarına göre gruplanarak bulunur (tek düzen okuması); satırda işaretleme
metne düzleşir. Stiller CSSOM ile verilir, katı CSP altında çalışır. Bir elementi tekrar bölmek önce eski bölmeyi geri alır.

## Örnek

```ts
import { splitText } from "march/motion/text";

const el = document.querySelector<HTMLElement>("h1")!;
const s = splitText(el, "word");

s.parts.forEach((p, i) => {
  p.animate({ opacity: [0, 1], transform: ["translateY(20px)", "none"] }, { duration: 400, delay: i * 80, fill: "both" });
});

// When you are done
s.revert();
```

## Sık yapılan hatalar

- `revert()`'i unutmak: element sarmalayıcı span'ları ve gizli kopyayı taşımaya devam eder.
- Bölünmüşken metni kendiniz değiştirmek: gizli kopya ile parçalar uyuşmaz.
- Satırların yeniden boyutlandırmayı izleyeceğini sanmak: satırlar bölme anında bir kez ölçülür.
