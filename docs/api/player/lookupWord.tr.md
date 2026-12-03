`lookupWord(dictionary, word, context)`, sözlük işlevinize tek bir kelimeyi sorar ve yanıtı hatırlar. `CaptionOverlay`, `TranscriptView` ve `LyricsView`, öğrenen bir kullanıcı kelimeye dokununca ya da üzerine gelince bir anlam (küçük bir çeviri) göstermek için bunu kullanır.

## Ne zaman kullanılır

- Dil öğrenme görünümleri: kelimeye dokunun, anlamını, sözcük türünü, söylenişini ve örneklerini görün.
- Bileşenlerle aynı önbellek ve hata kurallarına sahip kendi kelime düğmeleriniz için.
- Sözlüğünüzü tek kez çağıracaksanız gerekmez: o işlevi doğrudan çağırın.

## Parametreler

- `dictionary`: `(word, context) => Gloss | null | Promise<...>` biçiminde bir `Dictionary` işlevi. Sizindir: bir API çağrısı, yerel bir tablo, herhangi bir şey.
- `word`: kelime. Noktalama sözlüğe ulaşmasın diye önce `bareWord()` kullanın.
- `context`: bir `GlossContext`: `lang` (kelimenin dili), `target` (açıklanacak dil) ve `cue` (kelimenin içinde olduğu ipucu ya da `null`).

## Dönüş değeri

Bir `Promise<Gloss | null>`. `Gloss`, `{ gloss, pos?, ipa?, examples? }` biçimindedir. Yanıt sözlük işlevi, dil çifti ve (kelimenin dilinde) küçük harfe çevrilmiş kelime başına önbelleğe alınır; sözlük kelime başına bir kez çağrılır. Metin `gloss` içermeyen sonuç bilinmiyor (`null`) sayılır. Fırlatılan hata ya da reddedilen söz de `null` verir ama unutulur; sonraki çağrı yeniden dener.

## Örnek

```tsx
import { type Dictionary } from "march/ui";
import { bareWord, lookupWord } from "march/player";

const dictionary: Dictionary = async (word, { lang, target }) => {
  const r = await fetch(`/api/gloss?w=${encodeURIComponent(word)}&from=${lang}&to=${target}`);
  return r.ok ? await r.json() : null; // { gloss: "book", pos: "noun" }
};

const gloss = await lookupWord(dictionary, bareWord("kitap,"), { lang: "tr", target: "en", cue: null });
gloss?.gloss; // "book"
```

## Sık yapılan hatalar

- Her çizimde yeni bir sözlük işlevi oluşturmak: önbellek o işleve göre tutulur, her yeni işlev boş başlar.
- `null` değerini kalıcı saymak: başarısızlık bir sonraki çağrıda yeniden denenir.
