`patchCue(cue, patch)`, bir ipucunun yeni alanlarla kopyasını döndürür ve zengin veriyi tutarlı tutar. Yeni `text` farklıysa biçimli parçalar (`spans`) atılır; kelime zamanları (`words`) da metinleri artık yeni metni yazmıyorsa atılır.

## Ne zaman kullanılır

- Bir parçanın dışında tek bir ipucunu kendiniz değiştirirken ve düzenleyiciyle aynı güvenceyi isterken.
- Kendi düzenleme komutlarınızı kurarken: `setCue()` belirli sıradaki ipucu için bunu çağırır.
- Yalnız zamanları değiştiriyorsanız ipucunu kendiniz yayabilirsiniz; metin değişebiliyorsa bunu kullanın.

## Parametreler

- `cue`: kopyalanacak `Cue`.
- `patch`: ayarlanacak alanların `Partial<Cue>` değeri.

## Dönüş değeri

Yeni bir `Cue`; özgün değişmez. `patch.text` farklı bir metinse sonuçta `spans` olmaz; `words` ise yalnız birleşik metinleri yeni metne eşitse (satır sonları ve dış boşluklar yok sayılır) kalır.

## Örnek

```tsx
import { patchCue } from "march/player";

const cue = {
  start: 4, end: 6, text: "Hello world",
  words: [{ text: "Hello ", start: 4, end: 5 }, { text: "world", start: 5, end: 6 }],
};

patchCue(cue, { end: 7 }); // words are kept
patchCue(cue, { text: "Hello there" }); // words no longer spell the text: dropped
```

## Sık yapılan hatalar

- `{ ...cue, text }` yaymak ve eski karaoke zamanlarını tutmak: eski `words` artık metne uymaz.
- Bir parçayı yeniden sıralamasını beklemek: tek bir ipucunu ele alır. Parça için `setCue()` kullanın.
