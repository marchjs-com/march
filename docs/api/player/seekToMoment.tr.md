`seekToMoment(player, where?)`, `MomentShare`'in alıcı yanıdır: anı adresten (`#t=1:23`, `?t=83`, `#t=1m23s`) okur ve uzunluk bilindiğinde oynatıcıyı oraya götürür. Sayfa açılırken bir kez çağırın.

## Ne zaman kullanılır

- Paylaşılan bir bağlantıyı tam o anda açmak: bir bölüm, şarkı ya da video.
- Bir oynatıcı gösteren ve `#t=` değerine uyması gereken her sayfa.
- Bağlantıyı üretmek için `MomentShare` ya da `march/av`'ın `momentUrl()` işlevini kullanın.

## Parametreler

- `player`: `march/av`'dan bir `MediaPlayer`.
- `where`: okunacak adres: bir metin, `href` taşıyan bir nesne (`Location`) ya da `null`. Varsayılan: geçerli sayfanın konumu.

## Dönüş değeri

Saniye olarak an ya da adreste yoksa `null`. Oynatıcı süresini zaten biliyorsa hemen atlar; yoksa `loadedmetadata` olayını bekler, bir kez atlar ve dinleyiciyi kaldırır. Çalmayı başlatmaz: tarayıcılar bunu bir jest olmadan izin vermez.

## Örnek

```tsx
import { mediaPlayer } from "march/av";
import { seekToMoment } from "march/player";

const player = mediaPlayer("/media/episode-4.mp3");

// "https://site.com/ep/4#t=1:23" opens at 83 s
const at = seekToMoment(player);
at; // 83, or null when the address has no moment

seekToMoment(player, "/ep/4?t=125"); // 125
```

## Sık yapılan hatalar

- Oynatıcı yokken çağırmak: önce oynatıcıyı oluşturun.
- Otomatik oynatma beklemek: yalnız konum ayarlanır; kullanıcı yine çal'a basar.
