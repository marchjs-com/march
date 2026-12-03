`detectTextBands(video, canvas, options?)`, bir videonun geçerli karesine bakar ve görüntüye gömülü yazı bantlarını (bir tabela, alt üçte bir başlığı, ekrandaki skor) bulur. Döndürdüğü dikdörtgenler doğrudan `avoidShift()`'e gider; altyazılar onların yolundan çekilir.

## Ne zaman kullanılır

- Denetlemediğiniz bir videonun üstünde akıllı altyazı konumu için.
- Ekrandaki yazıdan kaçması gereken her katman için.
- Bir OCR değildir: yazının büyük olasılıkla nerede olduğunu bulur, ne yazdığını değil.

## Parametreler

- `video`: oynayan `HTMLVideoElement`.
- `canvas`: iş için verdiğiniz (gösterilmeyen) tuval. 160 x 90 olarak yeniden boyutlandırılır.
- `options.rows`: incelenecek dikey bölgeler, yüksekliğin `[başlangıç, bitiş]` kesirleri. Varsayılan: alttaki %40 ve üstteki %20: `[[0.6, 1], [0, 0.2]]`.
- `options.threshold`: bir satırın meşgul sayılması için genişliğin keskin açık-koyu kenarlara sahip olması gereken payı, varsayılan `0.14`.

## Dönüş değeri

Her bant için bir `AvoidRect` (karenin kesirleri) dizisi; videonun henüz karesi yoksa (genişlik yok ya da hazır durumu 2'nin altında) `[]`, kare okunamıyorsa `null`; bu, tuvali kirleten başka kökenli bir videoda olur. Tek meşgul satırlar gürültü sayılıp atılır (ufuk, çit): bir bant en az üç örnek satır yüksekliğindedir.

## Örnek

```tsx
import { avoidShift, detectTextBands } from "march/player";

const canvas = document.createElement("canvas"); // never added to the page

setInterval(() => {
  const bands = detectTextBands(video, canvas); // [] / bands / null
  if (!bands) return; // cross-origin video: keep the normal position
  const dy = avoidShift({ top: 0.84, bottom: 0.96, left: 0.1, right: 0.9 }, bands);
  captionBox.style.transform = `translateY(${dy * 100}%)`;
}, 500);
```

## Sık yapılan hatalar

- `null` değerini "yazı yok" saymak: "bakılamıyor" demektir; normal konuma dönün.
- Her karede çalıştırmak: birkaç bin piksel okur; saniyede birkaç kez örnekleyin.
