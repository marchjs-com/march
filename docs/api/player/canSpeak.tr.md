`canSpeak()`, tarayıcının metni sistem sesiyle yüksek sesle okuyup okuyamadığını (Web Speech API'nin konuşma sentezi) söyler. Bir "söyleniş" düğmesi gösterip göstermeyeceğinize karar vermek için kullanın.

## Ne zaman kullanılır

- Cihaz konuşamıyorsa bir sözlük anlamında, şarkı sözü kelimesinde ya da dökümde konuşmacı düğmesini gizlemek.
- `systemSpeak()` ile kendi ses kaynağınız arasında seçim yapmak.
- Belirli bir dilin sesinin var olduğunu denetlemez: yalnız özelliğin varlığını söyler.

## Dönüş değeri

Hem `speechSynthesis` hem `SpeechSynthesisUtterance` varsa `true`, yoksa `false` (sunucuda çizim, bazı gömülü görünümler). Her seferinde genel nesneleri okur; sayfa hazır olmadan çağırmak güvenlidir.

## Nasıl çalışır

Durumsuz, düz bir işlevdir. `CaptionOverlay`, `TranscriptView` ve `LyricsView`, kendi `speak` işlevinizi vermediğinizde kelime düğmelerinin söyleniş sunup sunmayacağına karar vermek için bunu çağırır.

## Örnek

```tsx
import { canSpeak, systemSpeak } from "march/player";

export const Pronounce = (p: { word: string; lang: string }) =>
  canSpeak() ? <button onClick={() => systemSpeak(p.word, p.lang)}>Say it</button> : null;
```

## Sık yapılan hatalar

- Denetlemeden `systemSpeak()` çağırmak: ses yoksa sessizce çözülür; kullanıcı bir şey duymaz ve hata görünmez.
- `true` değerinin sesin dilinizi desteklediği anlamına geldiğini sanmak: sistem, verdiğiniz `lang` değerinden bir ses seçer.
