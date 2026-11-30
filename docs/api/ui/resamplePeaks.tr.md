`resamplePeaks(src, n, out?)` herhangi uzunluktaki bir tepe yüksekliği listesini tam `n` çubuğa sığdırır. Girdiyi `n`
eşit kovaya böler ve her kovanın en yüksek mutlak değerini tutar; böylece kısa bir sıçrama ortalamada kaybolmaz.
Girdi çubuklardan azsa girdiler tekrar eder. `Waveform` her çizimde bunu kullanarak `peaks`'i (ya da çözülmüş bir
dosyanın 1024 tepesini) genişliğine sığan çubuk sayısına çevirir. Kendi çubuklarını çizerken, bir sesin küçük çizgi
grafiğini yaparken ya da daha az sayı saklamak istediğinde kendin çağır.

## Parametreler

- `src` — tepeler: sayılardan oluşan herhangi bir dizi benzeri (`number[]`, `Float32Array`). Negatif değerler
  büyüklükleriyle (mutlak değer) sayılır; −1…1 arası ham dalga biçimi de olur.
- `n` — istenen çubuk sayısı.
- `out` — içine yazılacak, `n` uzunluğunda isteğe bağlı bir `Float32Array`. Çizim sırasında çöp üretmemek için her
  karede aynısını ver.

## Dönüş değeri

`n` değerli `Float32Array` (verdiğin `out` ya da yenisi); her değer 0–1'e sıkıştırılır. Boş `src` hep sıfır verir.

## Örnek

```ts
import { resamplePeaks } from "march/ui";

const peaks = [0.1, 0.9, 0.2, 0.4, 0.05, 0.6];
resamplePeaks(peaks, 3);   // Float32Array [0.9, 0.4, 0.6]  (the highest of each pair)
resamplePeaks(peaks, 12);  // each input fills two bars

// drawing loop: reuse one buffer
const bars = new Float32Array(48);
function frame(ctx: CanvasRenderingContext2D, data: Float32Array) {
  resamplePeaks(data, bars.length, bars);
  bars.forEach((v, i) => ctx.fillRect(i * 4, 40 - v * 40, 3, v * 40));
}
```

## Sık yapılan hatalar

- Ortalama beklemek: biçim ani vuruşlarını korusun diye kova başına bilerek en yüksek değeri tutar.
- 1'in üstünde değerler verip ölçekleneceğini sanmak: oranlanmaz, 1'e sıkıştırılır. Veri 0–1 değilse önce oranla
  (decodePeaks'in çıktısı zaten öyledir).
