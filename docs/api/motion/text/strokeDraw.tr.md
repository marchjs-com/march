`strokeDraw(el, options?)` harflerin dış hatlarını kalemle çiziyormuş gibi çizer, sonra içini doldurur. Animasyon
süresince metni kendisinin SVG kopyasıyla değiştirir; çizgiyi böyle canlandırabilir.

## Ne zaman kullanılır

- İmza ya da logo açılışı tarzı başlık, tek satır, büyük puntolu: **strokeDraw**.
- Karakter karakter girişler: **rise**, **pop**. Metnin altından ya da üstünden çizgi: **underline**, **strike**.
- Uzun paragraf ya da çok satırlı metin: uygun değildir (aşağıya bakın).

## Nasıl çalışır

`strokeDraw` metni böler, görünen kutuyu bir kez ölçer (düzen, hiçbir şey değişmeden önce okunur) ve görsel kopyayı o
genişlik ve yükseklikte, tek bir `<text>` elementi taşıyan bir `<svg>` ile değiştirir. `<text>`'e `stroke-width: 1`,
çizgi ve dolgu rengi (`color` seçeneği, varsayılan `currentColor`) ve metinden çok uzun bir kesik çizgi deseni
verilir. `stroke-dashoffset` canlandırılır; dış hat çizilir, bekler, sonra sürenin son %30'unda `fill-opacity` 0'dan
1'e çıkar. Varsayılanlar: 2200 ms, `"in-out"` easing, `by: "line"`. Ekran okuyucular etkilenmez: gizli erişilebilir
metin kopyası yerinde kalır. Sonunda düz metin geri gelir (`keep` false); `{ out: true }` geriye oynatır.

Seçenekler: `color` ve ortak `TextOptions` (`duration`, `easing`, `delay`, `out`, `essential`). `delay`, `duration`
üstüne eklediği tek zamanlamadır: tüm metin tek bir SVG olduğundan `stagger` ve `from` etkisizdir. `TextAnimation`
döndürür. Azaltılmış harekette dolu hâle atlar.

## Örnek

```ts
import { strokeDraw } from "march/motion/text";

const logo = document.querySelector<HTMLElement>(".logo-word")!;
// The effect inherits the font from the element, so size it in CSS first
logo.style.fontSize = "64px";

strokeDraw(logo, { color: "#6366f1", duration: 2800 });
```

## Sık yapılan hatalar

- Satır saran metinde kullanmak: SVG, tüm metin kutusu boyutunda tek bir satırdır; saran metin eskisi gibi dizilmez.
  Tek satırla sınırlayın.
- Kalın yazı tipleri: çizgi 1px olduğundan kalın yazıda dış hat ince kalır ve düz bir belirmeye benzer.
