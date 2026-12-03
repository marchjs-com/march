`loadCaptionTrack(src, lang?)`, `loadCaptions()` işlevinin eski adıdır: bir altyazı ya da şarkı sözü dosyasını adresten alır ve `CueTrack` olarak döndürür. Aynı işlevdir (`loadCaptionTrack === loadCaptions`), mevcut kod çalışmaya devam etsin diye durur.

## Ne zaman kullanılır

- Zaten `loadCaptionTrack` alan mevcut kod için.
- Yeni kod için `march/captions` içindeki `loadCaptions` tercih edilir; davranış aynıdır.

## Parametreler

- `src`: bir altyazı ya da şarkı sözü dosyasının adresi. Biçim, baytlardan ve dosya adından algılanır; `march/captions`'ın okuduğu her biçim (SRT, WebVTT, LRC, ASS, TTML ve daha fazlası) olabilir, karakter kümesi de algılanır.
- `lang`: parçaya (`track.lang`) ve kendi dili olmayan ipuçlarına yazılan isteğe bağlı dil kodu.

## Dönüş değeri

Bir `Promise<CueTrack>`. Bütün sayfa için adres başına tek istek yapılır: söz önbelleğe alınır, yeniden istemek aynı parçayı anında verir. Başarısızlık unutulur, sonraki çağrı yeniden dener. Baytlar ilk kullanımda yüklenen `march/net` üzerinden gelir.

## Örnek

```tsx
import { loadCaptionTrack } from "march/player";

const track = await loadCaptionTrack("/media/song.lrc", "tr");
track.cues.length; // the lines of the song
track.lang; // "tr"

// the same URL again does not fetch twice
const again = await loadCaptionTrack("/media/song.lrc");
```

## Sık yapılan hatalar

- Dönen parçayı yerinde düzenlemek: aynı adresi isteyen herkesle paylaşılır. Kopyaları düzenleyin (düzenleme işlevleri yeni parça döndürür).
- Önbelleğin yenilenmesini beklemek: önbellek sayfa boyunca yaşar; aşmak için adrese bir sorgu metni ekleyin.
