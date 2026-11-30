`ledFrame(cols, rows)` boş bir LED resmi oluşturur: tüm LED'leri sönük, `cols` × `rows` LED'lik bir ızgara. Sonucu
`LedMatrix`'e vermeden önce üzerine çizdiğin tuvaldir. Tüm LED parçaları bu aynı yapıyla çalışır: PixelFont metni
bunun içine yerleştirir, PixelSprite ve LedEyes bunun içine çizer, LedBoard geçişleri için iki tanesini karıştırır.

## Ne zaman kullanılır

- Kendi resmini LED LED çiziyorsun (gösterge, oyun, küçük bir grafik): `ledFrame` ile bir resim oluştur, sonra
  `setLed` ve `blit` kullan.
- Resmin sabit ve yazması kolay: `ledArt([".#.", "###"])` resmi metinden kurar; ya da metin satırlarını doğrudan
  `LedMatrix frame`'e ver.

## Nasıl çalışır

Sonuç düz bir nesnedir; sınıf ya da sinyal değildir:

- `cols`, `rows` — boyut (aşağı yuvarlanır; eksi değerler 0 olur).
- `lit` — `cols × rows` parlaklık değerinden oluşan bir `Uint8ClampedArray`, satır satır: dizin `y * cols + x`. 0
  sönük, 255 tam parlak; aradaki değerler LED'i kısar. 300 yazarsan 255 saklanır (dizi değeri sınırlar).
- `rgb` — aynı uzunlukta, LED başına bir renk tutan `Uint32Array`; renk `0xRRGGBB + 1` olarak saklanır (`ledColor`'a
  bak). 0 "ekranın rengini kullan" demektir.

İki düz tipli diziden oluştuğu için tek bir resmi her kare için yeniden kullanabilirsin: animasyon karesi başına yeni
bellek ayrılmaz.

## Parametreler

- `cols` — yatayda LED sayısı.
- `rows` — dikeyde LED sayısı.

## Dönüş değeri

Tüm LED'leri sönük ve renksiz yeni bir `LedFrame`.

## Örnek

```tsx
import { onCleanup } from "march";
import { LedMatrix, ledFrame, setLed } from "march/led";

function Diagonal() {
  let $tick = 0;
  const f = ledFrame(8, 8);
  const id = setInterval(() => { $tick = ($tick + 1) % 8; }, 200);
  onCleanup(() => clearInterval(id));       // stop when the component is removed
  // the function reads $tick, so LedMatrix repaints on each step
  return <LedMatrix frame={() => { f.lit.fill(0); setLed(f, $tick, $tick); return f; }} color="green" pitch={12} />;
}
```

## Sık yapılan hatalar

- Resmi yerinde değiştirip ekranın bunu kendiliğinden fark etmesini beklemek: resimler reaktif değildir. Resmi bir
  sinyal okuyan fonksiyondan döndür ya da bir sinyale yeni bir resim ata.
- `lit[x * rows + y]` diye dizinlemek: yerleşim satır satırdır, `y * cols + x`. Resmin dışındaki LED'leri de atlayan
  `setLed`'i tercih et.
