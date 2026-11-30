`textWidth(text, options?)` bir metnin piksel yazı tipinde kaç LED genişliğinde olduğunu, çizmeden önce söyler. LED
ekranlarının yerleşim sorularını yanıtlar: bu metin 32 LED'lik panoya sığar mı, ekranın kaç sütunu olmalı, ortalamak
için çizime nereden başlamalıyım. `layoutText` ile aynı kuralları kullanır (orantılı harfler, sabit genişlikte
rakamlar, `:emoji:` belirteçleri, yedek karakterler); bu yüzden sayı her zaman çizilecek olanla aynıdır.

## Ne zaman kullanılır

- Ekranı metnine göre boyutlandırmak, kendi LedMatrix çiziminde metni ortalamak ya da sağa yaslamak veya PixelFont ile
  kayan bir LedBoard arasında seçim yapmadan önce mesajın sığıp sığmadığına bakmak: **textWidth**.
- Pikselleri de istiyorsan: `layoutText`'i bir kez çağır ve `frame.cols`'u oku; ölçmeyi ve yerleştirmeyi ayrı yapma.

## Nasıl çalışır

Metni `layoutText` ile yerleştirir ve resmin `cols` değerini döndürür. Yani bedeli tam bir yerleşimdir (yeni bir resim
ayrılır ve harfler çizilir): ara sıra yapılan kontroller için sorun değil, her animasyon karesinde çok sayıda dizeyi
ölçen bir döngüde israftır. Yükseklik her zaman 8 LED'dir (`PIXEL_FONT_HEIGHT`); bu yüzden yalnız genişlik döner.

## Parametreler

- `text` — ölçülecek metin.
- `options` — `layoutText` ile aynı: `font` (`"5x7"` varsayılan, `"8x8"`), `spacing` (varsayılan 1), `space`
  (varsayılan 3, "8x8"de 4). `rgb` ve `time` genişliği değiştirmez.

## Dönüş değeri

LED cinsinden genişlik (tam sayı; boş dize için 0).

## Örnek

```tsx
import { If, Else } from "march";
import { PixelFont, LedBoard, textWidth } from "march/led";

// a door sign: short names stand still, long ones scroll
function DoorSign(props: { name: string }) {
  const COLS = 48;
  const fits = () => textWidth(props.name, { font: "8x8" }) + 2 <= COLS;   // +2: PixelFont's margin of 1 on each side
  // If re-checks fits() when the name changes and swaps the two components
  return <If when={fits()}>
    <PixelFont text={props.name} font="8x8" cols={COLS} color="amber" />
    <Else><LedBoard text={props.name} font="8x8" cols={COLS} rows={10} color="amber" /></Else>
  </If>;
}
```

## Sık yapılan hatalar

- Seçenekleri unutmak: "5x7" ile ölçülen genişlik "8x8" ya da başka aralıkla çizilen metin için yanlıştır. Çizerken
  kullandığın seçeneklerin aynısını ver.
- Ölçekli bir ekranla karşılaştırmak: LedBoard her yazı tipi pikselini `scale` LED olarak çizer (16 satırda 2); orada
  metin `textWidth × scale` genişliğindedir.
