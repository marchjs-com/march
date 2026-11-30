`dateFormatOf(locale)`, bir dilin tarih yazma sırasını `date()` maskesinin anlayacağı biçim metni olarak verir: `"tr"`
için `"DD.MM.YYYY"`, `"en-US"` için `"MM/DD/YYYY"`, `"ja"` için `"YYYY/MM/DD"`. Tarayıcının `Intl`'ine 23 Kasım 2001 gibi
bir tarihin o dilde nasıl göründüğünü sorar ve parçaları dilin kendi ayraçlarıyla `DD`, `MM`, `YYYY`'ye çevirir.
`format` vermezseniz `date()` ve `dateTime()` bunu çağırır.

## Ne zaman kullanılır

- Beklenen biçimi alanın yanında kullanıcının dilinde göstermek ya da dilin sırası üzerine kendi biçiminizi kurmak:
  `dateFormatOf(loc) + " HH:mm"`.
- Başka bir bileşenin tarih metnini maskenin kabul edeceği biçimle eşleştirmek.
- Tarih değerini biçimlendirmek için kullanmayın; `Intl.DateTimeFormat` ya da `formatMask(iso, date())` kullanın.

## Parametreler

- `loc` — dil etiketi (`"tr"`, `"en-GB"`, `"ar-EG"`).

## Dönüş değeri

`DD`, `MM`, `YYYY` ve ayraçlardan oluşan biçim metni. Görünmez yön işaretleri atılır, sonuç kırpılır. Dil geçerli
değilse `"YYYY-MM-DD"`.

## Örnek

```ts
import { dateFormatOf, date } from "march/mask";

dateFormatOf("tr");      // "DD.MM.YYYY"
dateFormatOf("en-US");   // "MM/DD/YYYY"
dateFormatOf("en-GB");   // "DD/MM/YYYY"
dateFormatOf("ja");      // "YYYY/MM/DD"

// A date + time mask with seconds in the visitor's order:
const stamp = date({ locale: "tr", format: `${dateFormatOf("tr")} HH:mm:ss` });
```

## Sık yapılan hatalar

- Ay adı ("Kas") ya da iki haneli yıl beklemek: yalnız sayısal `DD`, `MM`, `YYYY` biçimi döner.
- Bazı diller Latin dışı rakam ya da başka takvim kullanır; maske ASCII rakam alır (Arapça rakamları çevirir), hedef
  dillerinizin ne ürettiğini denetleyin.
