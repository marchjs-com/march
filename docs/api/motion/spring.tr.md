`spring`, bir sayının (ya da sayı listesinin) başka bir değeri yay fiziğiyle kovalamasını sağlar. Hedefi döndüren bir
fonksiyon verirsiniz; size ona doğru kayan, biraz aşan ve oturan bir değer döner. Sonuç tepkisel bir fonksiyondur:
JSX'te ya da türetilmiş değerde okursanız sayfa onu izler. Hedef yolun ortasında değiştiğinde hızını koruduğu için
sürüklediğiniz, takip ettiğiniz ya da sık yeniden hedeflediğiniz şeylerde doğal hisseder.

## Ne zaman kullanılır

- Başka bir değeri canlı, fiziksel bir hisle izlemesi gereken değer: panel konumu, imleç takipçisi, ölçek, grafik
  değeri, kaydırıcı tutamacı: **spring**.
- Bir değerden diğerine sabit süreli, yumuşatılmış, aşmasız hareket: `tween`.
- Bir öğenin CSS'ini ya da özniteliklerini keyframe'lerle animasyonlamak: `animate`.
- Bir animasyonun içinde yavaşlama eğrisi olarak yay: `springEase`.

## Nasıl çalışır

`spring(source, options)`, `source()`'u bir etkide okur; bu yüzden kaynağın okuduğu sinyal değiştikçe yeniden
hedeflenir. Sonra yay denklemini hareket saatinde küçük adımlarla ilerletir (genel hız ve duraklatma geçerlidir);
konum ve hız hedefin `precision` yakınına gelince kare geri çağrısını kendisi durdurur, dinlenirken maliyeti yoktur.
Dönen `Animated` değer bir fonksiyondur: çağırmak mevcut sayıyı (ya da diziyi) verir ve abone eder; ayrıca `peek()`
(abone olmadan oku), `moving()` (hâlâ gidiyorsa true, tepkisel) ve `snap(v)` (animasyonsuz hemen `v`'ye atla, hız
sıfır) vardır. Diziler tüm elemanlarıyla birlikte animasyonlanır. Azaltılmış harekette değer hedefe atlar. Mevcut
sahiple birlikte temizlenir.

## Parametreler

- `source` — `() => number` ya da `() => number[]`; tepkisel okunur. İlk değer başlangıç konumudur.
- `options.stiffness` — yay gücü, varsayılan 170: yüksek olan daha hızlı ve keskindir.
- `options.damping` — sürtünme, varsayılan 26: düşük olan daha çok aşar ve sallanır; `2 * sqrt(stiffness * mass)`
  civarında aşma olmaz.
- `options.mass` — varsayılan 1: yüksek olan daha ağır ve yavaştır.
- `options.precision` — durmak için konum ve hızın hedefe ne kadar yaklaşması gerektiği, varsayılan 0.01.

## Dönüş değeri

Bir `Animated<T>`: `()`, `.peek()`, `.moving()`, `.snap(v)`.

## Örnek

```tsx
import { spring } from "march/motion";

function Follower() {
  let $x = 0;
  let $y = 0;
  // the dot lags behind the pointer and settles with a little overshoot
  const pos = spring(() => [$x, $y], { stiffness: 220, damping: 18 });
  return (
    <div class="stage" on:pointermove={(e: PointerEvent) => { $x = e.offsetX; $y = e.offsetY; }}>
      <i class="dot" style={{ transform: `translate(${pos()[0]}px, ${pos()[1]}px)` }} />
    </div>
  );
}
```

## Sık yapılan hatalar

- Kaynak sinyali verdiğiniz fonksiyonun dışında okumak: `spring($x)` fonksiyon değil sayı alır; `spring(() => $x)`
  yazın.
- Dönen diziyi değiştirmek: motorun çıktısıdır; kopyalayın.
- Çok yüksek `damping` ile düşük `stiffness`'ı birlikte vermek: değer sürünür ve oturması saniyeler sürer.
