`retimeCues(track, indexes, f)`, her başlangıç, bitiş ve kelime zamanını `f` işlevinizden geçirerek çok sayıda ipucunun zamanlarını bir anda değiştirir. Düzenleyicinin bir seçimi kaydırma, bir parçayı ölçekleme ya da kare hızları arasında dönüştürme yolu budur.

## Ne zaman kullanılır

- Bütün bir parçayı ya da seçimi daha geç veya erken kaydırmak (`x => x + 0.5`).
- Farklı bir hıza germek (25'ten 23,976 fps'e `x => x * 1.04271`).
- Kırpılmış bir girişten sonra sabit kaydırma.

## Parametreler

- `track`: bir `CueTrack`.
- `indexes`: değişecek ipuçlarının konumları, hepsi için `null`.
- `f`: saniyeden saniyeye bir işlev; her `start`, `end` ve kelime `start` / `end` değerine uygulanır.

## Dönüş değeri

Başlangıca göre sıralı yeni bir `CueTrack`. Her sonuç binde bire yuvarlanır ve negatif sonuçlar 0'da durur; çok erken kaydırılan parça negatif zaman yerine başta yığılır. `indexes` dışındaki ipuçlarına dokunulmaz.

## Örnek

```tsx
import { retimeCues } from "march/player";

const track = { cues: [{ start: 1, end: 2, text: "A" }, { start: 3, end: 4, text: "B" }, { start: 5, end: 6, text: "C" }] };

const later = retimeCues(track, null, (x) => x + 0.5); // everything half a second later
const part = retimeCues(track, [1, 2], (x) => x - 0.25); // only the last two
const fps = retimeCues(track, null, (x) => x * (25 / 23.976)); // 23.976 to 25 fps
```

## Sık yapılan hatalar

- `f` içinde milisaniye kullanmak: zamanlar saniyedir.
- İlk ipucunun başlangıcından fazla geri kaydırmak: birkaç ipucu 0'a sıkışır ve aralarındaki boşluğu kaybeder; önce ilk başlangıca bakın.
