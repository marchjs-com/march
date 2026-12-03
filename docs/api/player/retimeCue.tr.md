`retimeCue(track, i, start?, end?)`, `i` ipucuna yeni bir başlangıç, yeni bir bitiş ya da ikisini birden verir. Dışarıda bıraktığınız kenarlar olduğu gibi kalır. Bir ipucu bloğunun sol ya da sağ kenarını sürüklemenin yaptığı budur.

## Ne zaman kullanılır

- Bir ipucu kenarını sürüklerken ya da başlangıç veya bitiş alanına zaman yazarken.
- Bir satırı diğer kenarı kımıldatmadan uzatmak ya da kısaltmak için.
- Bir ipucunu uzunluğunu koruyarak taşımak için `moveCue()` kullanın.

## Parametreler

- `track`: bir `CueTrack`.
- `i`: ipucunun sırası. Olmayan sıra parçayı değiştirmeden döndürür.
- `start`: saniye olarak yeni başlangıç; korumak için `null` / `undefined`. Negatif değerler 0'da durur.
- `end`: yeni bitiş; korumak için `null` / `undefined`.

## Dönüş değeri

Başlangıca göre sıralı yeni bir `CueTrack`. Bir ipucu `MIN_CUE`'dan kısa olmaz: yalnız başlangıç verilmişse başlangıç bitişten `MIN_CUE` geride tutulur, aksi halde bitiş dışarı itilir. Kelime zamanları, her kelime yeni kenarların içinde kalacak biçimde sıkıştırılır.

## Örnek

```tsx
import { retimeCue } from "march/player";

const track = { cues: [{ start: 5, end: 8, text: "A line" }] };

retimeCue(track, 0, 4.5); // starts earlier, same end
retimeCue(track, 0, null, 9); // same start, ends later
retimeCue(track, 0, 6, 6); // too short: end is pushed to 6.1 (MIN_CUE)
```

## Sık yapılan hatalar

- "Koru" demek için `0` vermek: `0` gerçek bir zamandır. Bir kenarı korumak için `null` ya da `undefined` verin.
- Çakışma denetimi beklemek: komşular değiştirilmez.
