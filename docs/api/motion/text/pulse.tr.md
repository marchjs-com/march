`pulse(el, options?)` karakterleri sırayla şişirip küçültür; metnin içinden tekrar tekrar bir büyüme dalgası geçer. Bu
bir döngüdür: metin görünür kalır, yalnızca boyutu değişir.

## Ne zaman kullanılır

- Canlı göstergesi, "kayıt yapılıyor" etiketi, biraz canlı kalması gereken çağrı: **pulse**.
- Aşağı yukarı giden dalga: **wave**. Zıplama: **bounce**. Boyut değiştirmeyen parlama: **glow**.
- Tek seferlik vurgu: **pop**.

## Nasıl çalışır

Metin karakterlere bölünür. Her biri `transform` değerini `scale(1)` ile `scale(1.25)` arasında `direction:
"alternate"` ile (geri sıçramak yerine büyür sonra küçülür), `iterations: Infinity`, `"in-out"` easing, yön başına 600
ms ve 80 ms gecikmeyle oynatır; komşu karakterler hafif faz farklıdır ve şişme satır boyunca ilerler. Yalnızca
transform değiştiği için ucuzdur. Kendiliğinden bitmediğinden bölünme, düz metni geri koyan `stop()` çağrılana kadar
sürer.

Seçenekler ortak `TextOptions`'tır: kelimeleri şişirmek için `by: "word"`, hepsini birlikte oynatmak için `stagger:
0`, ortadan yayılması için `from: "center"`, kendiliğinden durması için sonlu `iterations`. Döngüler ekran dışındayken
ve "pause all" ile durur; azaltılmış harekette durağan kalır (`essential: true` verilmedikçe). `TextAnimation`
döndürür (`playback`, `split`, `finished`, `replay()`, `stop()`).

## Örnek

```ts
import { pulse } from "march/motion/text";

const live = document.querySelector<HTMLElement>(".live-badge")!;

// Words pulse together, three times, then the text is restored
pulse(live, { by: "word", stagger: 0, iterations: 3 });
```

## Sık yapılan hatalar

- `iterations: 3` ile üç tam "büyü ve küçül" döngüsü beklemek: `alternate` ile bir yineleme tek yöndür; 3 değeri
  büyü, küçül, büyü demektir. Normal boyutta bitmesi için çift sayı verin.
- Çok sayıda elementte aynı anda çalıştırmak: her döngü kare başına biraz maliyetlidir. Görünmeyenleri durdurun.
