`bareWord(token)`, bir parçanın iki ucundaki noktalamayı soyar ve kelimenin kendisini döndürür: `"dünya,"` olur `"dünya"`. Her yazı sisteminin harf ve rakamları kalır; ortadaki harflere dokunulmaz.

## Ne zaman kullanılır

- Bir altyazı ya da şarkı sözündeki kelime sözlük araması için düğmeye dönüşürken: `"dünya,"` değil çıplak kelimeyi arayın.
- Noktalamasız kelime saymak ya da karşılaştırmak için.
- Büyük / küçük harf ya da aksan düzeltmek için değil: yalnız uçları kırpar.

## Parametreler

- `token`: bir metin parçası, genelde noktalamanın yapıştığı tek kelime.

## Dönüş değeri

Başındaki ve sonundaki harf ya da rakam olmayan karakterler (Unicode harf ve sayılar) çıkarılmış metin. Uçlardaki tırnak, tire, virgül, nokta, parantez ve emoji gider; içerideki kesme işareti (`don't`) kalır. Hiç harf ya da rakamı olmayan parça boş metin olur.

## Örnek

```tsx
import { bareWord } from "march/player";

bareWord("dünya,"); // "dünya"
bareWord("“Merhaba!”"); // "Merhaba"
bareWord("don't"); // "don't"
bareWord("..."); // ""

const lookupAll = (line: string) => line.split(/\s+/).map(bareWord).filter(Boolean);
```

## Sık yapılan hatalar

- Kelime içindeki noktalamanın kalkmasını beklemek: `"e-mail"` olduğu gibi kalır.
- Boş sonucu unutmak: `"..."` gibi bir parça `""` verir; aramadan önce atlayın.
