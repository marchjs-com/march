`splitFlap(el, options?)` metni havalimanı tarzı çevrilen bir panoya dönüştürür: her karakter, kanatçıklar dönüyormuş
gibi sabit bir alfabeden geçer ve gerçek harfinde durur. Ekrandaki metin değişir, erişilebilir kopya gerçek metni korur.

## Ne zaman kullanılır

- Kalkış saatleri, skorlar, istasyon panosu görünümlü sayaçlar ("KALKIŞ 09:45"): **splitFlap**.
- Düzenli alfabe yerine rastgele glif gürültüsü: **scramble**, **decode**, **matrix**.
- Yukarı çıkan gerçek sayı: **counter** (biçimli değer) ya da **odometer** (rakam çarkları).

## Nasıl çalışır

`splitFlap` metni karakterlere böler ve hareket motorunun saatinde tek bir 0..1 değeri çalıştırır. Panonun alfabesi
varsayılan `chars` değeridir: `" ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ0123456789"` (boşluk, Q, W, X olmayan Türkçe büyük
harfler, sonra rakamlar). Her karakter bu kümeyi sırayla, bütün küme bir kez ve hedef konumuna kadar dolaşır; sırası
gelince gerçek glife oturur: ilki sürenin yaklaşık %15'inde, sonuncusu %100'ünde, rank sırasıyla. Karakterler kendi
genişliğine sabitlenir, pano kaymaz. Varsayılanlar: 2000 ms, `"linear"` easing. Sonunda düz metin geri gelir (`keep`
false).

Seçenekler: `chars` (kanatçıkların döneceği sırada kendi alfabeniz) ve ortak `TextOptions` (`duration`, `easing`,
`delay`, `from`, `out`, `essential`); `stagger` etkisizdir. `chars` içinde olmayan karakter (örneğin küçük harf)
kümeyi dolaşır, sonra kendini gösterir; bu yüzden pano metnini büyük harfle yazın. `TextAnimation` döndürür. Azaltılmış
harekette son metin anında görünür.

## Örnek

```ts
import { splitFlap } from "march/motion/text";

const gate = document.querySelector<HTMLElement>(".gate")!;
gate.textContent = "KALKIŞ 09:45";

// A custom alphabet: only digits, so numbers flip through 0-9 only
splitFlap(document.querySelector<HTMLElement>(".platform")!, { chars: " 0123456789" });
splitFlap(gate, { from: "start", duration: 2400 });
```

## Sık yapılan hatalar

- Büyük harfli alfabeli panoda küçük harf kullanmak: harfler büyük harflerden geçer, sonra küçüğe sıçrar. Metni büyük
  harfe çevirin (ya da harflerinizi `chars`'a ekleyin).
- Boşlukla başlamayan bir `chars`: panonun başlanacak boş kanatçığı olmaz.
