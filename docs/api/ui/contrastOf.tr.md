`contrastOf(a, b)` iki renk arasındaki WCAG kontrast oranını verir: 1 (aynı renk) ile 21 (beyaz üstünde siyah) arasında bir
sayı. "Bu yazı bu zeminde okunur mu?" sorusunu yanıtlar. `ColorPicker` bunu "beyazda" ve "siyahta" rozetleri ve AA, AA+
ya da AAA notuyla gösterir; tema için yazı rengi seçerken ya da kullanıcının seçimini denetlerken sen de çağırabilirsin.

## Ne zaman kullanılır

- Ön plan / zemin çiftini denetlemek: gövde metni, rozet, düğme üstündeki ikon.
- Kullanıcının seçtiği zemin için siyah ya da beyaz yazı seçmek: ikisini de hesapla, büyük olanı al.
- Rengi önce metinden okumak için `parse`; temanın hex dizeleriyle çalışan kendi kontrast yardımcısı ayrıdır,
  `contrastOf` ise çözümlenmiş renk alır.

## Parametreler

- `a`, `b` — `{ r, g, b, a }` renkleri, örneğin `parse`'tan. Sıra önemli değildir. Alfa yok sayılır: ikisi de tamamen
  opak kabul edilir; kullanıcı yarı saydam bir rengi zemin üstünde görüyorsa önce zeminle karıştır (`mix`).

## Dönüş değeri

1 ile 21 arasında bir sayı. WCAG 2 eşikleri: normal metin için en az 4,5 (AA notu), büyük metin (yaklaşık 24px ya da
kalın 19px) ve ikon, kenarlık gibi arayüz parçaları için en az 3, daha sıkı AAA için en az 7.

## Örnek

```ts
import { contrastOf, parse } from "march/ui";

const white = parse("#ffffff")!;
const orange = parse("#f2801f")!;

contrastOf(orange, white);            // about 2.7: too low for body text
contrastOf(parse("#000")!, white);    // 21

// Pick readable text for any background
const bg = parse(userColor);
if (bg) {
  const text = contrastOf(bg, white) >= contrastOf(bg, parse("#000")!) ? "#ffffff" : "#000000";
}
```

## Sık yapılan hatalar

- Renk dizesi vermek: argümanlar `Rgba` nesnesidir, `parse` kullan.
- Yarı saydam bir rengin hesaba katılacağını sanmak: alfa atılır.
- Sayıyı her yazı boyutu için kesin hüküm saymak: 3 ile 4,5 arası yalnız büyük metin ve metin olmayan arayüz için yeter.
