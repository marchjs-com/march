`finder(find, matchCase?)`, düzenleyicinin "bul" alanının arkasındaki düzenli ifadeyi kurar. Yazdığınız metin kaçışlanır; böylece `.` ya da `(` gibi karakterler harfiyen aranır, ifade genel ve Unicode uyumludur. Boş sorgu için `null` döndürür.

## Ne zaman kullanılır

- İpuçlarındaki eşleşmeleri `replaceText()` ile aynı biçimde saymak ya da vurgulamak.
- Özel karakterlerde asla hata vermemesi gereken bir bulma alanı.
- Tam düzenli ifade araması için kendi `RegExp`'inizi kurun.

## Parametreler

- `find`: aranacak metin, yazıldığı gibi.
- `matchCase`: büyük harfleri tam eşlemek için `true`. Varsayılan olarak arama büyük / küçük harfi yok sayar (`giu` bayrakları).

## Dönüş değeri

Bir `RegExp` (`gu` ya da `giu` bayraklarıyla) ya da `find` boşsa `null`. İfadede `g` bayrağı vardır: `test()` ya da `exec()` ile yeniden kullanırken `lastIndex` değerini sıfırlayın ya da `String.match` kullanın.

## Örnek

```tsx
import { finder } from "march/player";

const re = finder("(laugh)"); // parentheses are searched literally
const count = (text: string) => text.match(re!)?.length ?? 0;
count("(laugh) and (LAUGH)"); // 2: case is ignored

finder(""); // null
finder("Hi", true); // /Hi/gu, capitals must match
```

## Sık yapılan hatalar

- Aynı düzenli ifadeyi bir döngüde `.test()` ile yeniden kullanmak: `g` bayrağı `lastIndex` değerini çağrılar arasında tutar; `text.match(re)` kullanın.
- Türkçe noktalı / noktasız harf katlaması beklemek: standart büyük / küçük harf katlaması kullanılır (`i` ve `İ` farklıdır).
