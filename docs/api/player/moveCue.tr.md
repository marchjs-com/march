`moveCue(track, i, start)`, `i` ipucunu `start`'ta başlayacak ve uzunluğunu koruyacak biçimde taşır. Kelime zamanları (karaoke) aynı mesafe kadar birlikte gider. Sonuç başlangıca göre sıralanır.

## Ne zaman kullanılır

- Bütün bir ipucu bloğunu zaman çizelgesinde sürüklerken.
- Bir şarkı sözü satırını süresine dokunmadan daha geç ya da erken almak için.
- Yalnız bir kenarı değiştirmek için `retimeCue()`, çok ipucunu kaydırmak için `retimeCues()` kullanın.

## Parametreler

- `track`: bir `CueTrack`.
- `i`: ipucunun sırası. Olmayan sıra parçayı değiştirmeden döndürür.
- `start`: saniye olarak yeni başlangıç. Negatif değerler 0'da durur. Zamanlar binde bire yuvarlanır.

## Dönüş değeri

Yeni bir `CueTrack`. Bitiş `start + uzunluk` olur, her `words[k].start` ve `end` aynı miktarda kayar. Komşular itilmez; sonrasında ipuçları çakışabilir, `march/captions`'ın `validateCues` işlevi bunu bildirir.

## Örnek

```tsx
import { moveCue } from "march/player";

const track = { cues: [{ start: 10, end: 12.5, text: "Sing", words: [{ text: "Sing", start: 10, end: 12.5 }] }] };

const later = moveCue(track, 0, 11);
// cue: start 11, end 13.5; the word is shifted by one second too
```

## Sık yapılan hatalar

- Sonraki ipuçlarının kaymasını beklemek: yalnız bu ipucu taşınır. Bir aralık için `retimeCues()`, komşuları iten dokun-eşle için `tapStamp()` kullanın.
- Yeni bitişi vermek: ikinci bağımsız değişken başlangıçtır.
