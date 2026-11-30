`scrollFraction`, kaydırmayı şu anda, bir kez, 0 ile 1 arasında bir sayı olarak ölçer. Ya "bu kaydırıcı ne kadar
kaydırıldı" (en üstte 0, en sonda 1) ya da "bu öğe görünümden ne kadar geçti" (altta girerken 0, üstten çıkarken 1).
`scrollTimeline`, `scrollIndicator`, `parallaxLayers` ve `stickyReveal`'in ölçüm adımıdır; animasyon değil yalnızca
değer istiyorsanız doğrudan kullanın.

## Ne zaman kullanılır

- Kendi kodunuzda anlık ilerleme gerekiyorsa (canvas çizmek, adım seçmek): **scrollFraction**.
- Kaydırma değiştikçe bu değerle çağrılmak istiyorsanız: `onScrollProgress(options, fn)`.
- Animasyonun kaydırmayı izlemesi için `scrollTimeline`; ilerleme çubuğu için `scrollIndicator`; sinyal için
  `scrollProgress`.

## Nasıl çalışır

Yerleşimi çağırdığınız anda okur (dinleyici ya da önbellek yoktur); bu yüzden döngüde değil, bir kare geri çağrısında
ya da `onScrollProgress` içinde çağırın.

- `track` yoksa: `source`'un (ya da sayfanın) kaydırma konumunun, kaydırılabileceği uzaklığa
  (`scrollHeight - clientHeight`; `axis: "x"` için genişlik, RTL çalışsın diye mutlak değerle) oranı. Kaymayan kaynak
  0 verir.
- `track` varsa: öğenin kaydırma alanından geçişi. Öğenin üst kenarı alanın altına değdiğinde 0, alt kenarı üstten
  çıktığında 1; alan görünüm penceresidir ya da `source`'un kutusudur.
- `range: [a, b]` ilerlemenin yalnızca o kısmını 0..1'e eşler ve dışında sabitler: `[0.2, 0.8]`, %20'ye kadar 0, %80'den
  sonra 1'dir.

## Parametreler

Bir `ScrollSource` nesnesi:

- `source` — kayan öğe (varsayılan: sayfa).
- `track` — görünümden geçişi izlenecek öğe (varsayılan: yok, kaydırma konumunun kendisi).
- `range` — ilerleme oranı olarak `[başlangıç, bitiş]`, varsayılan `[0, 1]`.
- `axis` — `"y"` (varsayılan) ya da `"x"`.

## Dönüş değeri

0 ile 1 arasında bir sayı.

## Örnek

```ts
import { scrollFraction, frameLoop } from "march/motion";

// draw a hero canvas that follows how much of its section has passed
function bindHero(section: HTMLElement, draw: (p: number) => void) {
  return frameLoop(() => {
    // 0 when the section enters at the bottom, 1 when it has left at the top;
    // the middle 60 % of that passage drives the drawing
    draw(scrollFraction({ track: section, range: [0.2, 0.8] }));
  });
}
```

## Sık yapılan hatalar

- Öğe belgede değilken çağırmak: kutu boştur, sonuç anlamsızdır.
- Scroll işleyicisinde toplu işlemeden kullanmak: yerleşim okur; kare başına bir kez çalışan `onScrollProgress`'i kullanın.
- 0..1'in "öğe tamamen görünür" demek olduğunu sanmak: izlenen öğede 0,5 geçişin ortasıdır, ekranı doldurduğu an
  değildir.
