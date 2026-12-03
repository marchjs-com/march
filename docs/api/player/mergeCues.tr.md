`mergeCues(track, i)`, `i` ipucunu ondan sonraki ipucuyla birleştirir. Sonuç daha erken başlangıçta başlar, daha geç bitişte biter; iki metin tek boşlukla eklenir.

## Ne zaman kullanılır

- Bir düzenleyicide "Sonrakiyle birleştir" düğmesi ya da `M` tuşu.
- Gereğinden fazla bölünmüş satırları düzeltmek.
- Bir ipucunu ikiye bölmek için `splitCue()` kullanın.

## Parametreler

- `track`: bir `CueTrack`.
- `i`: iki ipucunun ilkinin sırası. `i` ipucu ya da sonraki ipucu yoksa parça değişmeden döner.

## Dönüş değeri

İki ipucu yerine tek ipucu olan yeni bir `CueTrack`. İlk ipucunun alanları (konuşan, konum, tür…) korunur; `spans` atılır. Kelime zamanları yalnız iki ipucunda da kelime varsa korunur (ilk ipucunun son kelimesi bir boşluk kazanır); aksi halde `words` atılır.

## Örnek

```tsx
import { mergeCues } from "march/player";

const track = { cues: [
  { start: 0, end: 1.5, text: "Good evening" },
  { start: 1.6, end: 3, text: "everyone" },
] };

const merged = mergeCues(track, 0);
merged.cues[0]; // { start: 0, end: 3, text: "Good evening everyone" }
```

## Sık yapılan hatalar

- Önceki ipucuyla birleşmesini beklemek: sonrakiyle birleşir. Öncekiyle birleştirmek için `i - 1` verin.
- Farklı konuşanların ipuçlarını birleştirmek: yalnız ilk ipucunun konuşanı kalır.
