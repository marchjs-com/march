`slideIn(el, options?)` her karakteri yandan kaydırarak ve aynı anda görünür yaparak getirir. `rise` ve `drop`'tan farkı,
yönün yazı yönünü izlemesidir: soldan sağa metin soldan, sağdan sola metin (Arapça, İbranice) sağdan girer; hareket
her zaman okuma hissi verir.

## Ne zaman kullanılır

- Okuma çizgisi boyunca gelmesi gereken başlık, slogan ya da etiket: **slideIn**.
- Dikey girişler: **rise** (aşağıdan), **drop** (yukarıdan).
- Eğik ve hızlı bir varyant: **skewIn**. Kelimelerin 3B eğilerek gelmesi: **tilt**.
- Hareket ettirilmeyen, açılarak gösterilen satır: **wipe**.

## Nasıl çalışır

Element karakterlere bölünür (`splitText`; Arapça gibi harfleri birleşen yazılar kelimeye düşer, şekil bozulmaz).
`slideIn` başlarken `isRtl(el)` değerini bir kez okur: LTR için işaret `+1`, RTL için `-1`. Her karakter
`translateX(-1.2em)` (RTL'de aynalanır) değerinden `translateX(0em)` değerine, ayrıca `opacity` 0'dan 1'e gider.
Varsayılanlar: 600 ms, `"expo"` easing, karakter başına 30 ms gecikme. Mesafe `em` cinsindendir, yazı boyutuyla
ölçeklenir. Animasyon bitince düz metin geri gelir (girişlerde `keep` false); `{ out: true }` geriye doğru oynatır ve
`stop()`'a kadar karakterleri gizli tutar.

Seçenekler ortak `TextOptions`'tır (`by`, `duration`, `stagger`, `easing`, `delay`, `from`, `out`, `iterations`,
`keep`, `essential`). Azaltılmış hareket son duruma atlar. Dönüş değeri `playback`, `split`, `finished`, `replay()` ve
`stop()` içeren bir `TextAnimation`'dır.

## Örnek

```ts
import { slideIn } from "march/motion/text";

const tagline = document.querySelector<HTMLElement>(".tagline")!;

// Words instead of characters, entering from the middle outwards
slideIn(tagline, { by: "word", from: "center", stagger: 70 });
```

## Sık yapılan hatalar

- `dir="rtl"` değerini efekt başladıktan sonra vermek: yön yalnızca başlangıçta okunur.
- Uzun bir paragrafta `by: "char"` ile çok büyük `stagger` kullanmak: son karakter `stagger * adet` ms sonra başlar.
  Uzun metinde `by: "word"` ya da `by: "line"` seçin.
- Parçaların bölünmüş kalacağını sanmak: `keep: true` vermezseniz sonunda düz metne dönerler.
