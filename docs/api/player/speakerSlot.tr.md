`speakerSlot(name)`, bir konuşana 1 ile 8 arasında kararlı bir renk yuvası verir; bu sayı `--m-cat-1` ile `--m-cat-8` kategori renklerinin numarasıdır. Aynı ad her zaman aynı yuvayı alır; konuşan altyazıda, dökümde ve şarkı düetlerinde tek renk korur.

## Ne zaman kullanılır

- Kendi konuşan çiplerinizi, avatarlarınızı ya da döküm kenarlarınızı `SpeakerLabel` ile uyumlu renklendirmek.
- Bir CSS değişkenini elle seçmek: `var(--m-cat-${speakerSlot(name)})`.
- Tema rengi belirtecini doğrudan almak için `speakerColor()` kullanın.

## Parametreler

- `name`: konuşanın adı, gösterildiği gibi. Yuva karakterlerinden hesaplanır (kod noktalarının 31 tabanlı özeti); yazım ve büyük / küçük harf önemlidir.

## Dönüş değeri

1 ile 8 arası bir tam sayı. Aynı ad her oturumda ve her cihazda aynı sayıyı verir; farklı adlar bir yuvayı paylaşabilir (yalnız sekiz renk).

## Örnek

```tsx
import { speakerSlot } from "march/player";

speakerSlot("Mert"); // always the same number from 1 to 8

export const Dot = (p: { name: string }) => (
  <i style={{ background: `var(--m-cat-${speakerSlot(p.name)})`, display: "inline-block", width: 10, height: 10, borderRadius: 5 }} />
);
```

## Sık yapılan hatalar

- Her konuşanın farklı renk almasını beklemek: sekiz yuva vardır; daha çok konuşanda renkler tekrar eder.
- Değişen bir kimlik vermek (bugün `SPEAKER_00`, yarın bir ad): renk de değişir; hep aynı metni özetleyin.
