`secretParts(value, regions?)` bir dizgiyi gösterilebilecek ve gizlenmesi gereken parçalara ayırır. **Secret**'ın
arkasındaki saf fonksiyondur: Secret neyi maskeleyeceğine onunla karar verir. Maskeli bir değeri kendin çizdiğinde de
(bir tablo hücresi, tuval, dışa aktarma ya da sunucuda üretilen e-posta) onu çağırabilirsin; böylece maskeleme kuralı
her yerde aynı olur.

## Parametreler

- `value` — dizginin tamamı.
- `regions` — gizli aralıklar; her biri karakter dizinine göre `[start, end]`. `end` dahil değildir; negatif dizin
  sondan sayar (`-4` "sondan dört önce" demektir); `end` yoksa "sonuna kadar" demektir; dizginin dışındaki dizinler
  sınırlara çekilir. Varsayılan `[[4, -4]]`: ilk ve son dört karakter dışında her şey.

## Dönüş değeri

Sırasıyla `{ text: string; hidden: boolean }` dizisi. Bütün `text` değerlerini birleştirmek `value`'yu geri verir.
Aralıklar sıralanır; örtüşen ya da bitişik aralıklar tek bir gizli parçada birleşir. Boş aralıklar (`end <= start`)
atılır. Boş bir `value` `[]` döndürür.

Tek bir özel durum var: **varsayılan** bölgeler hiçbir şey gizlemeyecekse, yani değer 8 ya da daha az karakterse,
değerin tamamı tek bir gizli parça olarak döner. Kendi verdiğin bölgeler asla genişletilmez.

## Örnek

```ts
import { secretParts } from "march/ui";

secretParts("sk_live_abcdef123456");
// [{ text: "sk_l", hidden: false }, { text: "ive_abcdef12", hidden: true }, { text: "3456", hidden: false }]

secretParts("4111111111111111", [[4, 12]]);
// [{ text: "4111", hidden: false }, { text: "11111111", hidden: true }, { text: "1111", hidden: false }]

secretParts("12345678");
// [{ text: "12345678", hidden: true }]   (short value: the default hides all of it)

// your own masking for a CSV export, with the same rule as the Secret on screen
const masked = (v: string) => secretParts(v, [[0, -4]]).map((p) => (p.hidden ? "*".repeat(p.text.length) : p.text)).join("");
```

## Sık yapılan hatalar

- Gizli parçaları yine de sayfaya göndermek (`p.text`'i CSS bulanıklığıyla çizmek): amaç onları atmaktır. Secret'ın
  yaptığı gibi yerlerine maske çiz.
- Elle yazılmış `[[4, -4]]`'ün kısa bir değerde varsayılan gibi davranmasını beklemek: "hepsini gizle" kuralını
  yalnızca varsayılan dizinin kendisi tetikler.
- Bayt ya da grafem dizinleriyle saymak: dizinler JavaScript dizgi dizinleridir (UTF-16 kod birimleri); bir emoji iki
  sayılabilir.
