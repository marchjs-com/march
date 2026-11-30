`splitReveal(el, options?)` karakterleri iki yönden birden getirir: bir karakter aşağıdan yükselir, aradakiler yukarıdan
düşer ve taban çizgisinde buluşurlar. Fermuar kapanıyormuş gibi görünür.

## Ne zaman kullanılır

- Canlı ama düzenli hareketle "fermuar gibi" kapanması gereken başlık: **splitReveal**.
- Tek yön: **rise** (aşağıdan) ya da **drop** (yukarıdan).
- Karakterlerin rastgele dağılıp toplanması: **implode**.

## Nasıl çalışır

Metin karakterlere bölünür. `i` indeksli parça için başlangıç, `i` çiftse `translateY(110%)` (altta), tekse
`translateY(-110%)` (üstte); bitiş `translateY(0%)`, ayrıca `opacity` 0'dan 1'e. Kayma, karakterin kendi yüksekliğinin
yüzdesidir. Varsayılanlar: 700 ms, `"expo"` easing ve kısa 20 ms gecikme; kelime hızlıca kapanır. Yalnızca transform ve
opacity değişir. Sonunda düz metin geri gelir (`keep` false); `{ out: true }` geriye doğru oynatır ve karakterler zıt
yönlere çıkar.

Ortak `TextOptions` alır (`by`, `duration`, `stagger`, `easing`, `delay`, `from`, `out`, `iterations`, `keep`,
`essential`) ve `TextAnimation` döndürür (`playback`, `split`, `finished`, `replay()`, `stop()`). `by: "word"` ile
karakterler yerine kelimeler değişmeli gelir. Azaltılmış hareket sona atlar.

## Örnek

```ts
import { splitReveal } from "march/motion/text";

const heading = document.querySelector<HTMLElement>(".section-title")!;

// Zip from the centre outwards, then exit later
const a = splitReveal(heading, { from: "center" });
setTimeout(() => splitReveal(heading, { from: "center", out: true }), 4000);
```

## Sık yapılan hatalar

- Maske beklemek: karakterleri hiçbir şey kırpmaz; dar satır yüksekliğinde hareket sırasında komşu satırlarla
  çakışabilirler. Dikey boşluk ekleyin ya da `maskReveal` kullanın.
- `from` değiştirdikten sonra tek/çift sırasına güvenmek: değişimli yön karakter indeksine bağlıdır, gecikme sırasına
  değil.
