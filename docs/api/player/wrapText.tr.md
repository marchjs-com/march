`wrapText(measure, text, max)`, bir metni, bir metni ölçen işlev kullanarak `max`'tan geniş olmayan satırlara böler. Şarkı sözü kartının tuval çiziminin satır bölücüsüdür; ölçebilen her şeyle çalışır: `ctx.measureText`, eş aralıklı karakter sayısı, bir DOM yoklaması.

## Ne zaman kullanılır

- Tarayıcının sizin için sarmadığı bir tuvale metin çizerken.
- Görüntü dışa aktarmadan önce bir alıntıyı sabit genişliğe sığdırmak.
- LED yazı tipi için değil: LED bileşenlerinin sütun sayan kendi `wrapText`'i `march/led` içindedir.

## Parametreler

- `measure`: bir metni genişliğine çeviren işlev; `max` ile aynı birimde.
- `text`: metin; ardışık boşluklar (satır sonları dahil) tek boşluk sayılır.
- `max`: izin verilen en geniş satır.

## Dönüş değeri

Bir `string[]` satır. Kelimeler satıra sığdığı sürece eklenir. Boş bir satıra tek başına sığmayan kelime karakter (kod noktası) karakter parçalara kesilir; çok uzun kelime bile taşamaz. Boş metin `[]` verir.

## Örnek

```tsx
import { wrapText } from "march/player";

const ctx = document.createElement("canvas").getContext("2d")!;
ctx.font = "48px system-ui";

const lines = wrapText((s) => ctx.measureText(s).width, "A long line of a song that must fit the card", 600);
lines.forEach((l, i) => ctx.fillText(l, 60, 120 + i * 64));

// a simple character-count measure works too
wrapText((s) => s.length, "one two three four", 9); // ["one two", "three", "four"]
```

## Sık yapılan hatalar

- Çizdiğinizden farklı bir yazı tipiyle ölçmek: `measure` işlevini kurmadan önce `ctx.font` ayarlayın.
- Heceleme beklemek: kelimeler yalnız tek başına `max`'tan genişse kesilir.
