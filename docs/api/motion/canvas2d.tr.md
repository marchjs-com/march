`canvas2d(canvas, draw, state)` 2B bir canvas'ı hareket motorunun animasyonlayabileceği bir şeye dönüştürür. Sahneyi düz bir
sayı nesnesi (`{ phase: 0, amp: 20 }`) ve onu çizen bir `draw(state, ctx)` fonksiyonu olarak tanımlarsınız. Sonra `state`
alanlarını bir `timeline()` ile animasyonlarsınız; motor, tüm alanlar güncellendikten sonra canvas'ı kare başına bir kez yeniden
çizer. Aynı motor olduğu için hız, "hepsini durdur" ve azaltılmış hareket canvas için de geçerlidir.

## Ne zaman kullanılır

- DOM ve CSS ile ifade edilemeyen ya da onlar için fazla ağır prosedürel ve parçacık animasyonları (dalgalar, biçim
  değiştiren grafikler, üretken arka planlar): **canvas2d**.
- Kendiniz çizdiğiniz sayıları motorun zamanlaması, easing'i ve timeline'ı ile animasyonlamak: kendi
  `requestAnimationFrame` döngünüz yerine yine `canvas2d`.
- 3B ya da shader sahnesi: motorun `webgl()` hedefi aynı şekilde çalışır.
- Öğeler ve CSS'leri: doğrudan `animate(el, ...)`.

## Nasıl çalışır

`canvas2d`, kendi sürücüsünü (driver) taşıyan bir hedef nesne (`state`, `ctx`, `canvas`, `draw()`) döndürür. Bunu
`timeline()`'a `.add(target, { alan: [baslangic, bitis] }, options)` ile ekleyin ve durum alanlarını özellik olarak adlandırın.

- `state` içindeki sayılar, diziler ve renk metinleri yerinde ara değerlenir (kare başına bellek ayırma yok).
- Karenin alanları yazıldıktan sonra sürücü `draw(state, ctx)` fonksiyonunuzu bir kez çağırır. Canvas'ı sizin yerinize
  temizlemez: `ctx.clearRect(...)` ile başlayın.
- Canvas ekran dışındayken sahne çizilmez (motor canvas'ın görünürlüğüne bakar).
- `target.draw()` hemen yeniden çizer; yeniden boyutlandırmadan sonra çağırın.

## Parametreler ve dönüş

- `canvas`: bir `HTMLCanvasElement`, bir `OffscreenCanvas` ya da hazır bir 2B bağlam. Canvas için `"2d"` bağlamı
  `getContext` ile alınır.
- `draw(state, ctx)`: geçerli durumu çizer.
- `state`: animasyonlanan alanların ve başlangıç değerlerinin nesnesi; aynı nesne `draw`'a verilir.
- Dönüş: bir `Canvas2DTarget`.

## Örnek

```tsx
import { timeline, canvas2d } from "march/motion";

// An action: runs with the <canvas> element and its cleanup runs when the element is removed
function wave(canvas: HTMLCanvasElement) {
  const target = canvas2d(canvas, (s, ctx) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.beginPath();
    for (let x = 0; x <= canvas.width; x += 4) {
      ctx.lineTo(x, canvas.height / 2 + Math.sin(x / 30 + s.phase) * s.amp);
    }
    ctx.stroke();
  }, { phase: 0, amp: 20 });

  // Loop forever; the engine redraws once per frame
  const run = timeline()
    .add(target, { phase: [0, Math.PI * 2], amp: [10, 40] },
      { duration: 2000, iterations: Infinity, direction: "alternate" })
    .play();
  return () => run.cancel();
}

const Wave = () => <canvas use:wave width={400} height={120} />;
```

## Sık yapılan hatalar

- `draw` içinde canvas'ı temizlemeyi unutmak; her kare öncekinin üstüne çizer.
- Tanımlamadığınız `state` alanlarını okumak: yalnız `state` içinde bulunan alanların başlangıç değeri vardır.
- Yanına kendi `requestAnimationFrame` döngünüzü yazmak: bu küresel durdurma ve hızı atlar.
