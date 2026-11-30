`morph(el, options?)` bir metin listesini dolaşır; her birini bir sonrakine çapraz solma ve bulanıklıkla eritir. Anahtar
kelimesi değişen bir başlık ("Hızlı", "Küçük", "Erişilebilir") ya da birkaç dilde karşılama için bir döngüdür.

## Ne zaman kullanılır

- Kelimesi değişen kahraman satır, çok dilli karşılama: **morph** (yumuşak erime).
- Kelimenin aşağıdan yuvarlanıp yukarıdan çıkması: **wordCycle**. Yazılıp silinen kelime: **typeLoop**.
- Bir kez değişen metin (durum): bir sinyal ve `<If>` ya da bir giriş efekti kullanın.

## Nasıl çalışır

Kelimeler `options.words`'ten gelir; verilmediyse elementin kendi metninin `"|"` ile bölünüp kırpılmasından:
`<h1>Merhaba|Hello|مرحبا</h1>`. `morph` hepsini tek bir CSS grid hücresine yığar (`inline-grid`, her kelime `grid-area:
1 / 1`); element en uzun kelime kadar geniş olur ve çevresindeki hiçbir şey sıçramaz. Her kelime `hold` ms (varsayılan
1600) gösterilir, sonra son `duration` ms içinde (değişim süresi, varsayılan 500) bir sonrakine çapraz solar: çıkanın opacity'si düşer, gelenin yükselir ve
bir kelime ne tam görünür ne tam gizliyken en çok 8px `filter: blur(...)` alır. Son kelimeden sonra tekrar ilkine
erir. Erişilebilir kopya, kelimelerin ", " ile birleşimidir; ekran okuyucu hepsini bir kez okur.

Sonsuza dek çalışır (`iterations: Infinity`) ve `stop()`'a kadar yapısını korur (`keep: true`); `stop()` özgün metni geri
koyar. Seçenekler: `words`, `hold`, `duration` (değişim süresi) ve ortak `TextOptions` (`iterations`, `delay`, `essential`);
`by`, `stagger` ve `from` onda yoktur. Azaltılmış hareket ilk
kelimeyi gösterir ve dolaşmaz. `TextAnimation` döndürür.

## Örnek

```ts
import { morph } from "march/motion/text";

const el = document.querySelector<HTMLElement>(".hero-word")!;

// Words supplied in code instead of the "|" syntax
const a = morph(el, { words: ["Merhaba", "Hello", "Hola", "Bonjour"], hold: 2000 });

// Later
a.stop();
```

## Sık yapılan hatalar

- Kelimeleri elementte "|" yerine ", " ile yazmak: tek uzun metin sayılır. `|` ya da `words` kullanın.
- Elementin genişliğinin kelimeye göre değişmesini beklemek: bilerek en geniş kelimeye sabittir.
- Elementi kaldırmadan önce `stop()` çağırmayı unutmak.
