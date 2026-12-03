`setCue(track, i, patch)`, `i` numaralı ipucunun `patch` ile değiştiği yeni bir parça döndürür. Altyazı düzenleyicisinin temel düzenlemesidir: diğer her düzenleme de aynı biçimde, parçadan parçaya saf bir işlev olarak yazılır.

## Ne zaman kullanılır

- Bir ipucu satırında yazarken: `text`, `speaker`, `start` ya da `end` değiştirmek.
- Bölme, birleştirme ya da yapışma mantığı gerekmeyen her tek ipucu değişikliği.
- Bir ipucunu kelimeleriyle taşımak için `moveCue()`, kenarlarını değiştirmek için `retimeCue()` kullanın.

## Parametreler

- `track`: bir `CueTrack`.
- `i`: ipucunun sırası. Olmayan bir sıra parçayı olduğu gibi bırakır.
- `patch`: uygulanacak `Partial<Cue>`; `patchCue()` ile işlenir.

## Dönüş değeri

Yeni bir `CueTrack` (hiçbir şey değişmediyse aynı nesne). `patch` içinde `start` varsa ipuçları yeniden başlangıca göre sıralanır; liste sırası her zaman zamansaldır.

## Örnek

```tsx
import { setCue } from "march/player";

let track = { cues: [{ start: 1, end: 3, text: "First" }, { start: 4, end: 6, text: "Second" }] };

track = setCue(track, 1, { text: "Second line", speaker: "Ece" });
track = setCue(track, 1, { start: 0.5, end: 0.9 }); // now first in the list: order is by start
```

## Sık yapılan hatalar

- `start` değiştikten sonra eski sırayı tutmak: ipucu yer değiştirmiş olabilir. İçeriğinden ya da `id`'sinden yeniden bulun.
- `track.cues` dizisini kendiniz değiştirmek: her düzenleme yeni bir parça döndürür, böylece geri alma eskisini saklayabilir.
