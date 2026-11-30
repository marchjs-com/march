`rawAt(formatted, displayPos)`, görünen metindeki bir imleç konumunu ham değerdeki konuma çevirir: ondan önce kaç ham
karakter olduğunu verir. Maske üzerine kendi girdi davranışını yazanlar için alt düzey bir yardımcıdır.
`"(555) 12"` metninde 4. indeksteki imleç üç ham rakamdan (`555`) sonradır, `rawAt` 3 döndürür.

## Ne zaman kullanılır

- Özel bir düzenleyicide seçimi ya da imleci alanın metninden ham değere eşlemek: **rawAt**.
- Ters yön (ham indeksten imlece): `displayAt`.
- Yalnız değer bağlayan uygulama kodunda ikisine de gerek yoktur: `TextInput mask` ve `maskInput` yapar.

## Parametreler

- `formatted` — `mask.format(raw)` sonucu (`pos` dizisi kullanılır: `pos[i]`, `i`. ham karakterin görünen indeksidir).
- `displayPos` — `formatted.text` içinde bir indeks.

## Dönüş değeri

0 ile ham değerin uzunluğu arasında bir sayı: görünen indeksi `displayPos`'tan küçük ham karakterlerin sayısı.
Sabit karakterler sayılmaz.

## Örnek

```ts
import { compile, rawAt, displayAt } from "march/mask";

const m = compile("(999) 999");
const f = m.format("55512");          // text "(555) 12", pos [1, 2, 3, 6, 7]

rawAt(f, 4);      // 3: the caret after "(555" has three raw characters before it
rawAt(f, 0);      // 0
displayAt(f, 3);  // 4: the caret that follows the third raw character
```

## Sık yapılan hatalar

- `Formatted` nesnesi yerine ham metni geçirmek.
- Başka bir değerin konumunu kullanmak: `pos` o `format()` sonucuna aittir.
