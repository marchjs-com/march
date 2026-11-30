`setLed(frame, x, y, lit?, rgb?)` bir `LedFrame`'in tek bir LED'ini ayarlar: ne kadar parlak olduğunu ve isteğe bağlı
olarak kendi rengini. LED ailesinin en küçük çizim adımıdır, `march/led`'in "buraya bir piksel koy" komutu.
Koordinatlar sol üst köşeden sayılır; `x` sağa, `y` aşağı doğru artar.

## Ne zaman kullanılır

- LED LED çizerken: göstergeler, grafikler, oyun tahtası, imleç, pırıltılar.
- Bütün bir şekli bir konuma kopyalamak `blit` ile daha hızlı ve kısadır; sabit bir çizim `ledArt` ile metin olarak
  daha kolay yazılır.

## Nasıl çalışır

`x` ve `y` tam sayıya kesilir. Nokta resmin dışındaysa (eksi ya da `>= cols` / `>= rows`) çağrı hiçbir şey yapmaz;
böylece kenardan taşan şekilleri kontrol yazmadan çizebilirsin. Aksi halde `lit` değerini `frame.lit[y * cols + x]`
konumuna, `rgb` değerini aynı dizinle `frame.rgb`'ye yazar. Bir şey döndürmez, resmi yerinde değiştirir; ekran ancak
LedMatrix'e resmin değiştiği bildirildiğinde yeniden boyanır (`ledFrame`'e bak).

## Parametreler

- `frame` — değiştirilecek `LedFrame`.
- `x`, `y` — LED'in 0'dan başlayan sütunu ve satırı.
- `lit` — parlaklık 0–255. Varsayılan 255 (tam). 0 LED'i söndürür; 255'ten büyük değerler sınırlanır.
- `rgb` — LED'in resimde saklanan biçimdeki rengi, `ledColor("#ff8800")` ile elde edilir. Varsayılan 0: ekranın rengi
  (ekranın `color` prop'u ya da temanın vurgu rengi). Yalnız ekranın `color` değeri `"rgb"` (varsayılan) iken görünür.

## Örnek

```tsx
import { LedMatrix, ledFrame, setLed, ledColor } from "march/led";

// a small bar chart: one column per value, from the bottom up
function Spark(props: { values: number[] }) {
  const ORANGE = ledColor("#ff8a00");
  const picture = () => {
    const f = ledFrame(props.values.length, 8);
    props.values.forEach((v, x) => {
      for (let y = 0; y < Math.min(8, v); y++) setLed(f, x, 7 - y, 200 + y * 7, ORANGE);
    });
    return f;
  };
  return <LedMatrix frame={picture} shape="square" gap={0.1} pitch={8} label="Recent activity" />;
}
```

## Sık yapılan hatalar

- `rgb` olarak CSS renk metni vermek (`"#f80"`): `rgb` saklanan sayıdır. `ledColor` ile bir kez çevir ve yeniden
  kullan.
- `0xff8800`'ü doğrudan vermek: saklanan renkler `0xRRGGBB + 1` biçimindedir; ham sayı bir adım kayar ve 0x000000
  "renk yok" diye okunur. Her zaman `ledColor`'dan geçir.
