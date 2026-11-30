`scramble(el, options?)` her karakteri rastgele bir glif olarak gösterir ve gerçek metne teker teker oturmasını sağlar;
bir mesajı çözen hacker terminali gibi. Ekrandaki metin değişir, ama erişilebilir kopya her zaman gerçek metni taşır.

## Ne zaman kullanılır

- Başlık, kod ya da durum için teknolojik, "çözülen" bir açılış: **scramble**.
- Çözülene dek gizli kalan, rastgele sırayla açılan karakterler: **decode** (ikili), **matrix** (yeşil glifler).
- Harfleri dönen pano: **splitFlap**. Yazma: **typewriter**. Yukarı sayan sayı: **counter**.

## Nasıl çalışır

`scramble` metni karakterlere böler ve hareket motorunun saatinde tek bir 0..1 değeri çalıştırır. Her karakter, bir
karakter kümesinden (varsayılan `ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=?`) rastgele bir glif gösterir; glif her
karede değil yaklaşık her 50 ms'de değişir, gürültü değil titreşim gibi okunur. Her karakter, sırasına göre
gerçek harfine oturur: ilki sürenin yaklaşık %15'inde, sonuncusu %100'ünde. Ölçmeden önce her karakter kendi
genişliğine sabitlenir (`pin`); farklı genişlikte glifler dönerken satır titremez. Varsayılanlar: 1400 ms, `"linear"`
easing. Sonunda düz metin geri gelir (`keep` false).

Seçenekler: `chars` (çözülmeden önce kullanılan glifler) ve ortak `TextOptions` (`duration`, `easing`, `delay`,
sondan, ortadan ya da rastgele çözmek için `from`, `out`, `essential`). `stagger` etkisizdir: çözülme sırası rank'lardan
gelir. `TextAnimation` döndürür. Azaltılmış harekette gerçek metin anında görünür.

## Örnek

```ts
import { scramble } from "march/motion/text";

const status = document.querySelector<HTMLElement>(".status")!;

// Resolve from the end, using only digits and symbols
scramble(status, { from: "end", chars: "0123456789#$%", duration: 1800 });
```

## Sık yapılan hatalar

- Boş `chars` vermek: dönülecek bir şey kalmaz. En az birkaç glif verin.
- Büyük paragraflarda kullanmak: her karakter yaklaşık 50 ms'de bir güncellenir. Bir iki satırla sınırlayın.
- `chars` içine geniş emoji koymak: karakter özgün genişliğine sabitlendiğinden daha geniş glifler taşabilir.
