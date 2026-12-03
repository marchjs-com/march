`heatPath(values, width?, height?, area?)`, 0 ile 1 arasındaki sayı listesinden geçen yumuşak bir SVG yolu çizer. `Seekbar` bunu "en çok oynatılan" ısı çizgisi için kullanır; zamana göre dinleyici düzeyi gibi her küçük çizgi grafik için de kullanabilirsiniz.

## Ne zaman kullanılır

- Az noktalı bir seri için (tekrar sayıları, dakikada ses yüksekliği) yumuşak çizgi ya da dolu şekil.
- Bir zaman çizelgesi için özel süslemeler.
- Eksenler, etiketler ya da etkileşim için değil: yalnız bir yolun `d` metnini döndürür.

## Parametreler

- `values`: 0 ile 1 arası sayılar (sıkıştırılır); ilk değer sol kenarda, son değer sağ kenardadır. Boş liste `""` döndürür; tek değer düz çizgi çizer.
- `width`: çizim kutusunun genişliği, varsayılan 1000.
- `height`: yükseklik, varsayılan 40. En yüksek değer yüksekliğin %92'sine ulaşır; çizgi üste değmez.
- `area`: `true` ise yol altta devam edip kapanır; böylece doldurabilirsiniz.

## Dönüş değeri

SVG `<path>` öğesinin `d` özniteliği için bir metin. Eğri her noktadan, kübik Bézier olarak yazılmış Catmull-Rom eğrisi ile geçer; sayılar bir ondalığa yuvarlanır ve kontrol noktaları kutu içinde tutulur (taşmaz).

## Örnek

```tsx
import { heatPath } from "march/player";

const plays = [3, 8, 20, 14, 30, 12, 5];
const max = Math.max(...plays);
const values = plays.map((n) => n / max);

export const Heat = () => (
  <svg viewBox="0 0 1000 40" preserveAspectRatio="none" width="100%" height="40">
    <path d={heatPath(values, 1000, 40, true)} fill="currentColor" opacity="0.25" />
    <path d={heatPath(values, 1000, 40)} fill="none" stroke="currentColor" />
  </svg>
);
```

## Sık yapılan hatalar

- Ham sayıları vermek: önce 0 ile 1 arasına getirin (en büyüğe bölün).
- Kullandığınız genişlik ve yüksekliğe eşit bir `viewBox` vermeyi unutmak: yol o zaman ölçeklenmez.
