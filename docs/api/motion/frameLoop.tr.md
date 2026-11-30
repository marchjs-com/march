`frameLoop(fn)`, hareket saatinin **her karesinde** siz durdurana kadar bir fonksiyonu çağırır ve ona bir önceki
kareden beri geçen süreyi verir. Bir bileşenin kendi çizim döngüsünü (canvas animasyonu, parçacık alanı, özel görselleştirme)
özel bir `requestAnimationFrame` olmadan çalıştırmasının yoludur: döngü, motorun genel hızını, "hepsini duraklat"ını,
ağır çekimini ve görünürlük kurallarını izler.

## Ne zaman kullanılır

- Bir bileşen içindeki canvas ya da WebGL çizim döngüsü.
- Her karede `dt` kadar ilerleyen fizik ya da simülasyon.
- Süre boyunca "A'dan B'ye" net bir değer olmayan şeyler: bitişi yoktur, `animate()` uymaz.
- Tek seferlik "bunu bir sonraki karede yap" için `frame()`; sayıların ya da özelliklerin sabit bir ara değerlemesi için
  `animate()` / `animateValue()`.

## Nasıl çalışır

`fn(dt)`, ortak saatin değerler yazıldıktan sonraki aşaması olan render aşamasına kaydedilir; çizim için doğru yer
burasıdır. `dt` **saat milisaniyesi** cinsindendir: genel hızla ölçeklenir (yarım hız yarım adım verir) ve hareket
duraklatılmışken hiç çağrı yapılmaz. Hareket için duvar saati değil `dt` kullanın; böylece döngünüz kontrollere uyar.

Döngü hiçbir sahibe bağlı değildir: dönen fonksiyonu çağırana kadar çalışır. Bileşen kaldırılırken onu durdurmak
bileşenin işidir.

## Parametreler

- `fn` (`(dt: number) => void`): her karede, son çağrıdan beri saatte geçen milisaniye ile çağrılır.

## Dönüş değeri

`() => void`: döngüyü durdurur.

## Örnek

```tsx
import { frameLoop } from "march/motion";

// A `use:` action: runs with the element, and the function it returns runs when the element is removed
function dot(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  let x = 0;
  // The loop belongs to no owner: returning `stop` ends it with the element
  return frameLoop((dt) => {
    // Speed in px per ms times dt: the same pace at any frame rate, and it obeys the global speed
    x = (x + 0.12 * dt) % canvas.width;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.beginPath();
    ctx.arc(x, canvas.height / 2, 8, 0, Math.PI * 2);
    ctx.fill();
  });
}

export function Dots() {
  return <canvas width={320} height={80} use:dot />;
}
```

## Sık yapılan hatalar

- Döngüyü temizlikte durdurmamak: sonsuza dek çalışmaya (ve ayrılmış bir canvas'a çizmeye) devam eder.
- Çağrı başına sabit miktarda hareket etmek (`x += 2`): hız kare hızına bağlı olur. `dt` ile çarpın.
- Kendi `requestAnimationFrame`'inizi yazmak: "hepsini duraklat"ı ve hız ayarını yok sayar.
- Azaltılmış harekette özel olarak çalışmasını beklemek: genel bir döngüdür; çizim süs amaçlıysa `reducedMotion()`'ı
  kendiniz kontrol edin.
