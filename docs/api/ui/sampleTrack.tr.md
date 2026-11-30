`sampleTrack(track, t)` tek bir soruyu yanıtlar: bu izin `t` anındaki (milisaniye) değeri nedir? Önizleme sahnesinin,
her şeritte çizilen değer eğrisinin ve bir şeride çift tıklayınca eklenen yeni anahtar karenin başlangıç sayısının
arkasındaki işlev budur. Saftır (sinyal yok, hiçbir şey değiştirilmez); bu yüzden her yerde çağırabilirsin: testte,
bir canvas çiziminde, kendi gezinme çubuğunda.

## Parametreler ve sonuç

- `track` — bir `TimelineTrack` (`{ id, target, prop, keys }`). Anahtar karelerin sıralı olması gerekmez; sıralı bir kopya
  kullanılır.
- `t` — ms cinsinden zaman.
- Bir sayı döndürür.

Değer şöyle bulunur:

- İlk anahtar kareden önce (ya da tam üstünde) değer ilk karenin değeridir; son kareden sonra son karenin değerinde
  kalır. Dışa doğru tahmin yürütülmez.
- İki kare `a` ile `b` arasında değer, `a.value`'dan `b.value`'ya **`b`'nin** yumuşatmasıyla (varsayılan `"in-out"`)
  ilerler; eğri hareket motorunun `ease()`'iyle çözülür, yani motor animasyonu oynatırken kullandığı işlevle. Aynı
  andaki iki kare sıçrama yapar.
- Hiç anahtar karesi olmayan iz, özelliğinin nötr değerini döndürür: `scale` ve `opacity` için `1`, diğerleri için `0`.

## Örnek

```ts
import { sampleTrack, type TimelineTrack } from "march/ui";

const slide: TimelineTrack = {
  id: "logo-x", target: "logo", prop: "x",
  keys: [{ at: 0, value: -120 }, { at: 800, value: 0, easing: "out" }],
};

sampleTrack(slide, -50);  // -120 (before the first key)
sampleTrack(slide, 400);  // somewhere between -120 and 0, shaped by "out"
sampleTrack(slide, 2000); // 0 (after the last key)
```

## Dikkat edilecekler

- Yumuşatma, parçanın **bittiği** kareye aittir; bu yüzden ilk karenin `easing`'i hiç okunmaz.
- Motorun tanımadığı yumuşatma adları hata fırlatmaz, motorun `"out"` eğrisine düşer.
- Bir modelin bütün izlerini tek seferde örneklemek için `sample` kullan.
