`upper(s, loc?)`, bir metni yalnız İngilizce kurallarıyla değil, seçilen dilin kurallarıyla büyük harfe çevirir.
Türkçede `i` harfi `İ`, `ı` harfi `I` olur; düz `toUpperCase()` `i` için `I` verir ve kelimeyi bozar. Maskeler bunu `A`
belirteci ("büyük harf") ve `text({ case: "upper" })` için kullanır.

## Ne zaman kullanılır

- Bir maskenin yanında gösterdiğiniz ya da sakladığınız metni maskenin kullandığı kurallarla büyütmek:
  `upper(ad, "tr")`.
- Dönüşümü alanın diline uyması gereken kendi belirtecinizi yazarken (`TOKENS`'a bakın).
- Metin dilden bağımsız kalması gereken bir kod ya da kimlikse düz `String.prototype.toUpperCase()` kullanın.

## Parametreler

- `s` — dönüştürülecek metin.
- `loc` — `"tr"` ya da `"de"` gibi bir dil etiketi. İsteğe bağlı. Verilmezse March'ın uygulama dili değil, tarayıcının
  kendi varsayılan dili kullanılır: maskeler uygulama dilini açıkça geçirir, aynı sonucu istiyorsanız siz de geçirin.

## Dönüş değeri

Büyük harfli metin. Dil etiketi geçersizse hata fırlatmak yerine `toUpperCase()`'e düşer.

## Örnek

```ts
import { upper, lower, pattern } from "march/mask";

upper("istanbul", "tr");   // "İSTANBUL"
upper("istanbul", "en");   // "ISTANBUL"
lower("DIYARBAKIR", "tr"); // "diyarbakır"

// A custom token that follows the field's language:
const plate = pattern("99 AAA 999", {
  locale: "tr",
  tokens: { A: { test: /^\p{L}$/u, transform: (c, loc) => upper(c, loc) } },
});
```

## Sık yapılan hatalar

- `upper(a, "tr")` ile `upper(a, "en")` sonuçlarını karşılaştırmak: `i` / `ı` için bilerek farklıdırlar.
- `loc` verilmediğinde uygulama dilinin kullanıldığını sanmak: kullanılan tarayıcı varsayılanıdır.
