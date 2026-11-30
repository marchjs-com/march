`lower(s, loc?)`, bir metni dilin kurallarıyla küçük harfe çevirir. Türkçede `I` harfi `ı`, `İ` harfi `i` olur; düz
`toLowerCase()` `I`'yı `i` yapar ve Türkçe kelimeler için yanlıştır. `upper()`'ın karşılığıdır ve
`text({ case: "lower" })`'ın arkasında çalışır.

## Ne zaman kullanılır

- Bir değeri `case: "lower"` verilmiş `text()` maskesiyle aynı şekilde düzenlemek: örneğin alana yazılan bir kodu
  karşılaştırmadan ya da saklamadan önce.
- Alanın dilinde küçülten özel bir belirteç `transform`'u yazarken.
- Her dilde aynı olması gereken kimlik ve anahtarlar için `toLowerCase()` kullanın.

## Parametreler

- `s` — dönüştürülecek metin.
- `loc` — `"tr"` gibi bir dil etiketi. İsteğe bağlı; verilmezse maskelerin kullandığı uygulama dili değil, tarayıcının
  varsayılan dili geçerlidir. Maskeyle aynı sonucu için açıkça geçirin.

## Dönüş değeri

Küçük harfli metin. Geçersiz dil etiketi hata fırlatmaz, `toLowerCase()`'e düşer.

## Örnek

```ts
import { lower, text } from "march/mask";

lower("DIYARBAKIR", "tr"); // "diyarbakır"
lower("İSTANBUL", "tr");   // "istanbul"
lower("DIYARBAKIR", "en"); // "diyarbakir"

// A field that keeps what is typed in lower case, in the app's language:
const slug = text({ allow: /[\p{L}\p{N}-]/u, case: "lower", max: 40 });
```

## Sık yapılan hatalar

- Farklı kaynaklardan gelen metinleri iki tarafa da aynı `loc`'u vermeden karşılaştırmak.
- Varsayılan olarak uygulama dilinin kullanılacağını beklemek: bunu yalnız maskeler sizin yerinize geçirir.
