`asciiDigits(s)`, başka klavyelerde yazılan rakamları sade `0`–`9` rakamlarına çevirir: Arapça-Hint (`٠١٢٣`), Farsça
(`۰۱۲۳`) ve tam genişlikli (`０１２３`) rakamlar. Metindeki geri kalan her şey olduğu gibi kalır. Arapça ya da Japonca
klavyede `٠٥٥٥` yazan birinin girdisini maske `0555` olarak görmelidir; bunu sağlayan yardımcı budur.

## Ne zaman kullanılır

Genelde kendiniz çağırmazsınız. Her maske girdiyi zaten bundan geçirir: desen maskeleri, `number()` ve `text()`
karakterleri denemeden önce çağırır, böylece `9` yuvası üç rakam ailesini de kabul eder. Maskenin dışında bir değeri
doğrularken ya da saklarken doğrudan kullanın; örneğin `١٢٣` ile `123`'ü aynı sorgu sayması gereken bir arama kutusu.

## Parametreler

- `s` — herhangi bir metin. Yalnız üç rakam aralığındaki karakterler çevrilir; harfler, ayraçlar ve boşluklar olduğu
  gibi döner.

## Dönüş değeri

Aynı uzunlukta yeni bir metin: ASCII olmayan her rakam `0`–`9` karşılığıyla değiştirilmiştir.

## Örnek

```ts
import { asciiDigits, formatMask } from "march/mask";

asciiDigits("٠٥٥٥ ۱۲۳ １２");   // "0555 123 12"
asciiDigits("Order #A-42");       // unchanged, no digits to convert

// A mask applies it for you, so Arabic digits fill a "9" slot:
formatMask("٥٥٥١٢٣٤٥٦٧", "(999) 999 99 99");  // "(555) 123 45 67"
```

## Sık yapılan hatalar

- Harfleri ya da para simgelerini çevirmesini beklemek: yalnız rakamları eşler.
- `maskInput()`'tan önce her tuşta çağırmak: maske bunu zaten yapar, ek çağrı bir şey değiştirmez.
- Sayıları okuyucunun kendi rakamlarıyla göstermek için kullanmak: çeviri ASCII'ye doğrudur. Gösterim için
  `Intl.NumberFormat` ya da dil verilmiş bir `number()` maskesi kullanın.
