`contrast(a, b)`, iki onaltılık renk arasındaki WCAG karşıtlık oranını verir: 1 (aynı renk) ile 21 (beyaz üzerinde siyah) arasında bir sayı. Sıradan bağımsızdır: `contrast(a, b) === contrast(b, a)`.

## Ne zaman kullanılır

- Bir temayı yayınlamadan önce yazı renginin zemininde okunur olduğunu denetlemek: WCAG AA normal yazı için en az 4,5, büyük yazı ve ikonlar için 3 ister.
- Kullanıcı okunmaz bir çift seçtiğinde uyaran renk düzenleyici yazmak (March'ın ThemeEditor'ü böyle yapar).
- Başarısız bir rengi yalnızca ölçmek değil *düzeltmek* için `ensureContrast`; dolgu üzerine beyaz mı siyah mı yazı konacağını seçmek için `onBrandFill`.

## Nasıl çalışır

İki renk onaltılık olarak okunur (`"#RRGGBB"` ya da 3 haneli `"#abc"`; baştaki `#` isteğe bağlıdır, ilk altı haneden sonrası, örneğin alfa çifti, yok sayılır), WCAG göreli parlaklığına çevrilir ve `(açık + 0,05) / (koyu + 0,05)` oranı döner. CSS çözümlemesi yoktur: `rgb()`, `hsl()`, `color-mix()` ve adlı renkler anlaşılmaz, anlamsız sayı verir.

## Parametreler ve dönüş değeri

- `a`, `b` — onaltılık renk metinleri.
- 1 ile 21 arasında bir sayı döner.

## Örnek

```ts
import { contrast } from "march/theme";

contrast("#000000", "#FFFFFF"); // 21
contrast("#767676", "#FFFFFF"); // about 4.54: just passes AA for body text

function check(text: string, bg: string) {
  const ratio = contrast(text, bg);
  return ratio >= 7 ? "AAA" : ratio >= 4.5 ? "AA" : ratio >= 3 ? "AA large text only" : "fail";
}
```

## Sık yapılan hatalar

- CSS fonksiyonu ya da değişkeni vermek (`"var(--m-text)"`, `"rgb(0 0 0)"`): yalnızca onaltılık çalışır. Önce hesaplanmış değeri oku.
- Saydam rengi ölçmek: alfa yok sayılır; ölçmeden önce rengi zeminle kendin karıştır.
