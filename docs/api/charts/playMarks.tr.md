`playMarks`, bir işaret kümesi için tek bir animasyon çalıştırır. Her işaretin kendi easing'i, süresi ve stagger gecikmesi
vardır (grafiğin `animate` prop'undan gelir), ama hepsi hareket motorunun tek bir saatine biner. Her karede `onUpdate`'inizi,
`i` numaralı işaretin 0'dan 1'e yumuşatılmış ilerlemesini veren `progress(i)` fonksiyonuyla bir kez çağırır.

Çok sayıda işareti birlikte çizen grafikler (çubuklar, dilimler, noktalar) işaret başına bir tween açmamak için bunu
kullanır. Grafik yazarlarına yöneliktir; uygulama kodunda grafiğin `animate` prop'u kullanılır.

## Ne zaman kullanılır

- Birlikte hareket eden ve tek yeniden çizimi paylaşan çok sayıda işaret (bir çubuk kümesi, bir pasta): `playMarks`.
- Sayısal alanları ara değerlenecek tek bir şekil (tek bir yay ya da çizgi): **tween**.
- Ayrılan işaretleri çıkış animasyonu bitene dek canlı tutmak: **presence** ile birlikte.

## Nasıl çalışır

Her `i < n` işareti için zamanlamayı `motionOf(how, { index: i, key: keyOf(i), phase })`'ten ister. Hareketi `null` olan
işaretlerin ilerlemesi hemen 1'dir. Easing motorun `ease`'i ile çözülür; süre, hareketin `duration`'ı, yoksa easing'in kendi
süresi, o da yoksa 600 ms'dir. Toplam süre en büyük `delay + duration`'dır.

`onUpdate(progress)` hemen, her işaret başlangıcında (gecikmesinden önce ilerleme 0) bir kez çağrılır; sonra her motor
karesinde; en sonunda da her şey hedefinde bitsin diye `() => 1` ile. `progress(i)`, gecikmeden önce 0, süre bittikten sonra
1, aradayken yumuşatılmış orandır.

Azaltılmış hareket açıksa ya da hiçbir işaret animasyonlanmıyorsa `null` döner ve hiçbir şey yapmaz; son durumu o zaman
kendiniz çizersiniz.

## Parametreler

- `n` — işaret sayısı.
- `how` — `animate` prop'u (sinyal olabiliyorsa önce `animateOf`).
- `phase` — `"enter"`, `"update"` ya da `"exit"`.
- `keyOf` — `i`. işaretin anahtarı; işaret başına `animate` fonksiyonuna iletilir.
- `onUpdate` — her karede `progress` ile çağrılır.

## Dönüş değeri

`{ cancel() }` ya da `null`. Yeni bir çalıştırma başlatmadan önce ya da temizlikte `cancel()` çağırın.

## Örnek

```ts
import { playMarks } from "march/charts";

const values = [4, 9, 6];
const bars: SVGRectElement[] = [];

const run = playMarks(values.length, { easing: "out", stagger: 60 }, "enter", (i) => `bar-${i}`, (p) => {
  values.forEach((v, i) => bars[i]!.setAttribute("height", String(v * 10 * p(i)))); // grow from 0
});
if (!run) values.forEach((v, i) => bars[i]!.setAttribute("height", String(v * 10))); // reduced motion: jump
```

## Sık yapılan hatalar

- `null` sonucunu yok saymak: yalnız `onUpdate` içinde çiziyorsanız hiçbir şey çizilmez.
- İlkini iptal etmeden ikinci bir çalıştırma başlatmak: ikisi de aynı işaretleri yazar.
