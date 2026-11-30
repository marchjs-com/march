`frame(fn)`, bir fonksiyonu **hareket saatinin bir sonraki karesinde** bir kez çalıştırır ve onu iptal etmeniz için bir
fonksiyon verir. Hareket motorunun `requestAnimationFrame` karşılığıdır: "tarayıcı değişikliklerimi uyguladıktan sonra,
bir sonraki boyamadan önce" iş yapması gereken bir bileşen bunu kullanır ve genel hız, duraklatma ve ağır çekim
kendiliğinden gelir.

## Ne zaman kullanılır

- DOM okuma ve yazmalarını toplulaştırmak için: bir kaydırma ya da işaretçi işleyicisi son değeri kaydeder ve bir kez
  `frame(update)` çağırır; iş kare başına en fazla bir kez yapılır.
- Yerleşim oturduktan sonra, bir kare sonra bir şey çalıştırmak için.
- Her karede tekrarlanan her şey için `frameLoop()`; kare hızını ölçmek için `frameMonitor()`.
- Bir değerin ya da öğenin düz animasyonu için `animate()`; kareleri kendiniz zamanlamanız gerekmez.

Bileşenlerde doğrudan `requestAnimationFrame` çağırmayın: böyle bir döngü genel hızı, "hepsini duraklat"ı ve test
saatini yok sayar.

## Nasıl çalışır

`frame`, `fn`'i motorun ortak saatine sıraya koyar. Bir sonraki tikte saat `fn(time)` çağırır; `time` ms cinsinden
saat zamanıdır (genel hızla ölçeklenir, hareket duraklatılmışken donar). Yalnızca bir kez çalışır; başka bir çağrı
için `frame`'i yeniden çağırın. Dönen fonksiyon, `fn` henüz çalışmadıysa onu sıradan çıkarır; sonradan çağırmak bir şey
yapmaz.

## Parametreler

- `fn` (`(t: number) => void`): yapılacak iş; `t` milisaniye cinsinden saat zamanıdır.

## Dönüş değeri

`() => void`: bekleyen çağrıyı iptal eder.

## Örnek

```tsx
import { frame } from "march/motion";

export function PointerGlow() {
  let el: HTMLDivElement;
  let x = 0, y = 0, pending = false;
  const paint = () => { pending = false; el.style.setProperty("--x", `${x}px`); el.style.setProperty("--y", `${y}px`); };

  return (
    <div
      bind:this={el}
      class="glow"
      on:pointermove={(e) => {
        // Many events per frame, one write per frame
        x = e.offsetX; y = e.offsetY;
        if (!pending) { pending = true; frame(paint); }
      }}
    />
  );
}
```

## Sık yapılan hatalar

- `fn`'in her karede çalışmaya devam etmesini beklemek: bir kez çalışır. Döngü için `frameLoop()` kullanın.
- Bileşen kareden önce kaldırılabiliyorsa temizlikte iptal etmeyi unutmak: dönen fonksiyonu saklayıp çağırın (örneğin
  `onCleanup` içinde).
- `t`'nin `performance.now()` olduğunu sanmak: o motorun saatidir; yavaşlatılabilir ya da duraklatılabilir.
