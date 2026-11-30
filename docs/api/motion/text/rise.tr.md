`rise(el, options?)` metni, her karakteri kendi satırının altından yukarı kaldırarak ve aynı anda görünür yaparak
getirir. Klasik "başlık geliyor" girişidir: sakin, okunaklı ve ucuzdur, çünkü yalnızca transform ve opacity oynatır.

## Ne zaman kullanılır

- Sayfa ya da kart göründüğünde belirmesi gereken bir başlık, bölüm adı veya sayı: **rise**.
- Aynı hareket yukarıdan: **drop**. Yandan: **slideIn**. Taşmalı (overshoot): **pop**.
- Karakterlerin sırayla aşağıdan ve yukarıdan gelmesi: **splitReveal**.
- Hareket değil yazma ya da sayma gerekiyorsa içerik efektleri (`typewriter`, `counter`).

## Nasıl çalışır

`rise`, elementin metnini `splitText` ile karakterlere böler (erişilebilir: ekran okuyucu gerçek cümleyi okumaya devam
eder) ve hareket motorunda tek bir zaman çizelgesi oynatır. Her karakter `transform: translateY(100%)` değerinden
`translateY(0%)` değerine ve `opacity` 0'dan 1'e gider; varsayılanlar 600 ms, `"expo"` easing ve karakterler arası 30
ms gecikmedir (stagger). Bittiğinde düz metin geri konur (girişlerde `keep` false). `{ out: true }` ile geriye doğru,
çıkış olarak oynar ve `stop()` çağırana kadar karakterler gizli kalır.

Tüm metin efektleri `TextOptions` seçeneklerini paylaşır: `by` (`"char"`, `"word"`, `"line"`), `duration`, `stagger`,
`easing`, `delay`, `from` (gecikmenin nereden başlayacağı: `"start"`, `"end"`, `"center"`, `"edges"`, `"random"`),
`out`, `iterations`, `keep` ve `essential`. Azaltılmış harekette metin doğrudan son haline atlar. Dönüş değeri bir
`TextAnimation`'dır: `playback`, `split`, `finished` (promise), `replay()` ve `stop()`. Aynı elementte başka bir metin
efekti çağrılırsa çalışan önce durdurulur.

## Örnek

```ts
import { rise } from "march/motion/text";

const title = document.querySelector<HTMLElement>("h1")!;

// Play once, then wait for the end
const a = rise(title, { stagger: 20, delay: 200 });
await a.finished;

// Play it again later, or as an exit
a.replay();
rise(title, { out: true }); // characters sink back down and stay hidden
```

## Sık yapılan hatalar

- Karakterlerin kırpılacağını sanmak. Parçalar maskesiz inline-block'tur; hareket sırasında üstteki komşuyla
  çakışabilirler. Metnin bir maskenin arkasından çıkması gerekiyorsa `maskReveal` kullanın.
- Metni hâlâ değişen bir elementte çağırmak: metin efekt başlarken bir kez okunur.
- `{ out: true }` sonrası `stop()` çağırmayı unutmak: karakterler siz durdurana ya da başka efekt oynatana kadar gizli
  kalır.
