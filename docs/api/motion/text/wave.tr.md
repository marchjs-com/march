`wave(el, options?)` bir metnin karakterlerini sırayla aşağı yukarı oynatır; satırın içinden geçen bir dalga gibi görünür.
Giriş efektlerinin aksine kendiliğinden bitmez: süsleme amaçlı bir döngüdür.

## Ne zaman kullanılır

- Kısa bir kelimede ya da logoda oyunbaz, sürekli bir vurgu: **wave**.
- Sırayla şişen karakterler: `pulse`. Hafifçe süzülen kelimeler: `float`. Zıplayan karakterler: `bounce`.
- Tek seferlik giriş: `rise` ya da `pop` gibi bir giriş efekti seçin.

## Nasıl çalışır

Metin karakterlere bölünür. Her karakter `transform`'u `translateY(0em)`'den `translateY(-0.35em)`'e ve geri
götürür (`direction: "alternate"`, easing `"in-out"`, `iterations: Infinity`); her karakterin başlangıcı öncekinden
**60 ms** geç olduğu için hareket satır boyunca ilerler. Bir karakterin bir turu 500 ms sürer. Yalnız `transform`
değiştiği için ucuzdur.

- Belirli sayıda turdan sonra durması için `iterations: 3` (ya da başka bir sayı) verin. `duration`, `stagger`,
  `easing`, `by`, `from` (örneğin dışa doğru dalga için `"center"`) ve `delay` her metin animasyonundaki gibi çalışır.
- Döngüler motorun "hepsini duraklat"ı ile ve öğe ekran dışındayken duraklar; azaltılmış harekette metin durur (ne
  döngü ne atlama olur).
- Döngü hiç bitmediği için düz metin kendiliğinden geri gelmez. İptal edip özgün metni geri koymak için `stop()`
  çağırın; örneğin bileşen kaldırılırken.
- Ekran okuyucular gerçek metni bir kez okur; hareket eden karakterler `aria-hidden`'dır.

## Dönüş değeri

Bir `TextAnimation` (`playback`, `split`, `finished`, `replay()`, `stop()`). Varsayılan `Infinity` ile `finished`
yalnızca `stop()`'tan sonra çözülür.

## Örnek

```tsx
import { wave } from "march/motion/text";
import { onCleanup } from "march";

function Greeting() {
  let hi!: HTMLElement;
  let anim: ReturnType<typeof wave> | undefined;

  queueMicrotask(() => { anim = wave(hi, { stagger: 80, from: "center" }); });
  onCleanup(() => anim?.stop());

  return <h2 bind:this={hi}>Tekrar hoş geldiniz</h2>;
}
```

## Sık yapılan hatalar

- Uzun paragraflarda kullanmak: her karakterde sürekli hareket okumayı yorar; bir kelime ya da logoyla sınırlayın.
- Kaldırılırken `stop()` çağırmayı unutmak: döngünün zaman çizelgesi çalışmaya devam eder.
- Varsayılan sonsuz döngüde `finished`'i beklemek: siz durdurana kadar çözülmez.
