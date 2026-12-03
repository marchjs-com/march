`tapStamp(track, state, t, mode, lang?)`, dokun-eşle'nin bir dokunuşudur: ortam çalarken her dokunuş (düzenleyicide Boşluk) sıradaki satırı ya da kelimeyi `t` zamanıyla damgalar. Her dokunuşta, son seferki döndürdüğü durumla çağırırsınız.

## Ne zaman kullanılır

- Şarkı sözünü ya da dökümü kulaktan zamanlamak: satırları yapıştırın (bkz. `linesToTrack()`), çalın, her satır başlarken dokunun.
- Karaoke zamanlamasını kelime kelime yapmak (`mode: "word"`).
- Tek seferlik ayarlar için `moveCue()`, `retimeCue()` ya da `setWordTime()` kullanın.

## Parametreler

- `track`: bir `CueTrack`.
- `state`: `{ cue, word }`: sıradaki damgalanacak ipucu ve kelime kipinde kelimesi. `{ cue: 0, word: 0 }` ile başlayın.
- `t`: dokunuşun zamanı, saniye (genelde oynatıcının şu anki zamanı).
- `mode`: `"line"` ya da `"word"`.
- `lang`: kelime zamanı üretilmesi gerekirse hece bölme dili (varsayılan `"tr"`).

## Dönüş değeri

`{ track, next }`. `next`, sonraki dokunuşun durumudur; son satırdan (ya da son satırın son kelimesinden) sonra `null`. Satır kipinde ipucu şimdi başlar ve uzunluğunu korur, öncesindeki ipucu şimdi biter, çakışacak sonraki ipuçları kayar. Kelime kipinde kelime şimdi başlar, önceki kelime şimdi biter, ilk kelime ipucunu başlatır; kelime zamanı olmayan ipucu önce zaman alır (`timeWords()`).

## Örnek

```tsx
import { type TapState } from "march/ui";
import { linesToTrack, tapStamp } from "march/player";

let track = linesToTrack("First line\nSecond line\nThird line");
let state: TapState | null = { cue: 0, word: 0 };

// call on every tap while the media plays
const onTap = (nowSeconds: number) => {
  if (!state) return;
  const r = tapStamp(track, state, nowSeconds, "line");
  track = r.track;
  state = r.next; // null after the last line
};
```

## Sık yapılan hatalar

- `next` değerini saklamamak: aynı durumla yeniden damgalamak aynı satırı yeniden zamanlar.
- Düzenleyicinin kendi dokun kipi açıkken kullanmak: `CaptionEditor` bunu zaten sizin için çağırır.
