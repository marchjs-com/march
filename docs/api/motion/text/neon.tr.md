`neon(el, options?)` metni titreyen bir neon tabelaya çevirir: her kelime yumuşak bir ışıkla parlar, kısa süre söner,
kekeleyerek tekrar yanar ve bu sonsuza kadar tekrarlanır. Bu bir giriş değil döngüdür: metin başlarken zaten görünürdür.

## Ne zaman kullanılır

- Bar, oyun salonu ya da "açık" tabelası, dramatik bir kahraman kelime, koyu zeminde vurgu: **neon**.
- Yumuşak nabız gibi sabit bir ışık halesi: **glow**. Büyüyüp küçülme: **pulse**. Gezen parlak bant: **shimmer**.
- Tek seferlik giriş: bunun yerine bir giriş (`fade`, `rise`) kullanın.

## Nasıl çalışır

Metin kelimelere bölünür (varsayılan `by: "word"`). Her kelime 3000 ms boyunca 8 anahtar karelik bir deseni `linear`
zamanlamayla ve kareler arasında sert `steps(1, end)` sıçramalarıyla döngüler: yanık (opacity 1,
`text-shadow: 0 0 4px currentColor, 0 0 14px currentColor`), %8'de sönük (opacity 0.35, gölge yok), %10'da yine yanık,
%50'de sönük, %53-58 arasında hızlı sön/yan/sön, sonra sona kadar yanık. Parlama `currentColor` kullanır, yani
elementin yazı rengini alır: inandırıcı tabela için parlak bir `color` verin (camgöbeği, eflatun, limon). 400 ms
gecikme kelimelerin eşzamansız titremesini sağlar.

`iterations` varsayılanı `Infinity`'dir; `stop()` çağırana (düz metin geri gelir) ya da sonlu bir `iterations`
verene kadar sürer. Döngüler ekran dışındayken ve "pause all" ile durur; azaltılmış harekette durağan kalır.
Seçenekler ortak `TextOptions`'tır; `TextAnimation` döndürür.

## Örnek

```ts
import { neon } from "march/motion/text";

const sign = document.querySelector<HTMLElement>(".open-sign")!;
sign.style.color = "#22d3ee";

const a = neon(sign, { stagger: 250 });
// Later, e.g. when the section is removed
a.stop();
```

## Sık yapılan hatalar

- Beyaz sayfada koyu gri metinde kullanmak: parlama `currentColor` olduğundan neredeyse görünmez. Koyu zeminde parlak
  renk gerekir.
- Elementi kaldırırken `stop()` çağırmayı unutmak: döngü durdurulana kadar çalışır.
- Uzun paragraflarda kullanmak: titreyen metin okunması zor ve yanıp sönmeye duyarlı kişileri rahatsız edebilir.
