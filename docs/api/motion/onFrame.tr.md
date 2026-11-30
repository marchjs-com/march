`onFrame(fn, options?)`, sen durdurana kadar fonksiyonunu hareket motorunun ortak saatinin her karesinde çağırır. Sürekli
yeniden hesaplanması gereken işlerin düşük seviyeli kancasıdır: canvas ya da WebGL çizim döngüsü, fizik adımı, elle
yazılmış animasyon, bir izleyici. March'taki her `animate()` ve yay aynı saat üzerinde çalışır; bu yüzden döngün onlarla
aynı adımda kalır ve genel hıza, "hepsini durdur"a ve arka plan sekmesi kısıtlamasına uyar.

## Ne zaman kullanılır

- Bitiş değeri olmayan özel döngü: parçacıklar, oyun adımı, canvas'ı yeniden çizmek: **onFrame**.
- İki değer arasında geçiş: **animate** / **animateValue**; işleri bitince kendileri durur.
- Bir sonraki karede bir kez olacak iş: **nextFrame**.
- Bir sinyalin değişimine tepki vermek: döngü değil, etki (effect).

## Nasıl çalışır

Motorun tek bir `requestAnimationFrame` döngüsü vardır. Her karede dört aşamayı sırayla çalıştırır: `"read"`,
`"update"`, `"write"`, `"render"`. `onFrame`, `fn`'i seçtiğin aşamaya (varsayılan `"update"`) kaydeder ve döngüyü
uyandırır. Hiçbir şey kayıtlı değilse döngü yine uyur; tarayıcı da arka plan sekmelerinde durdurur.

`fn(time, dt)` saat zamanını (ms) ve önceki kareden bu yana geçen ms'yi alır. İkisi de genel hız ve yavaş çekimle
ölçeklenir; yani `dt` kadar ilerleten bir döngü `motion.config({ speed: 0.5 })` değerini kendiliğinden izler. Hareket
durdurulmuşken (`motion.pauseAll()`) normal bir döngü hiç çağrılmaz. `essential: true` ile durdurulmuşken de çalışır ve
gerçek, ölçeklenmemiş zaman alır: kaydırma ölçümü, FPS izleyicisi, ilerleme göstergesi gibi çalışması şart olan işler
için kullan. `fn`'in fırlattığı hata `console.error` ile yazılır, döngü sürer.

## Parametreler

- `fn` - `(time: number, dt: number) => void`.
- `options.phase` - `"read"`, `"update"` (varsayılan), `"write"` ya da `"render"`. Okumalar (DOM ölçme) `"read"`'e, DOM
  yazmaları `"write"`'a, canvas ya da WebGL çizimi `"render"`'a, durum hesapları `"update"`'e gider.
- `options.essential` - `true` ise hareket durdurulmuşken de, ölçeklenmemiş zamanla `fn` çağrılmaya devam eder.
  Varsayılan `false`.

## Dönüş değeri

Bir durdurma fonksiyonu. `fn`'i döngüden çıkarır; hiç fonksiyon kalmazsa saat yine uykuya döner.

## Örnek

```tsx
import { onFrame } from "march/motion";

// an action: it gets the canvas element and returns its cleanup
function orbit(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  let angle = 0;
  // update: advance the state with dt, so the speed does not depend on the frame rate
  const stopUpdate = onFrame((_, dt) => { angle += dt * 0.002; });
  // render: draw what update computed
  const stopRender = onFrame(() => {
    ctx.clearRect(0, 0, 200, 200);
    ctx.beginPath();
    ctx.arc(100 + Math.cos(angle) * 60, 100 + Math.sin(angle) * 60, 8, 0, Math.PI * 2);
    ctx.fill();
  }, { phase: "render" });
  return () => { stopUpdate(); stopRender(); };
}

const Orbit = () => <canvas use:orbit width={200} height={200} />;
```

## Sık yapılan hatalar

- Çağrı başına sabit miktar ilerletmek (`x += 2`), `dt` ile değil: hız ekranın yenileme hızına bağlı olur ve genel hızı
  yok sayar.
- Dönen durdurma fonksiyonunu hiç çağırmamak: döngü saati uyanık tutar ve sonsuza dek çalışır. `onCleanup` içinde durdur.
- `"write"` aşamasında yerleşim okumak: okumalar için `"read"` seç ki yazmalarla karışmasın.
- Süs için `essential` kullanmak: kullanıcı hareketi durdurmuşken de çalışmaya devam eder; bunu bilgi veren işlere ayır.
