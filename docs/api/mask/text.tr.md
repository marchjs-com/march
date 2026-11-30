`text(options?)`, karakterleri tek tek süzülen serbest uzunlukta metin için bir maske kurar. `pattern`'den farklı olarak
sabit bir düzen yoktur: ham değer metnin kendisidir. Yalnız izin verilen karakterler önemliyse kullanın: IP adresi, sürüm
numarası, kullanıcı adı, slug, büyük harfle yazılması gereken kupon kodu.

## Ne zaman kullanılır

- İzinli karakter kümesi, harf büyüklüğü kuralı, azami uzunluğu ya da kendi denetiminiz olan her uzunlukta metin: **text**.
- Konumların sabit anlamı olduğu değerler (telefon, plaka): `pattern`.
- Sayılar: `number`. Tarihler: `date`.

## Parametreler

- `allow` — yazılan her karakterde denenen RegExp. Geçmeyen karakterler reddedilir (girdi `onReject` tetikler).
- `case` — `"upper"` ya da `"lower"`, dile göre uygulanır (Türkçe `i` → `İ`).
- `accept(raw)` — yazarken tüm değeri denetler: `false` reddeder, bir metin değeri düzeltir.
- `check(raw)` — hata iletisi ya da `null`; boş olmayan değerlerde çalışır.
- `complete(raw)` — alanın ne zaman tamam sayılacağı (varsayılan: boş değil ve `check` temiz).
- `max` — en fazla karakter.
- `locale` — harf büyüklüğünün dili (varsayılan: uygulama dili).
- `hint`, `inputmode` (varsayılan `"text"`), `autocomplete`, `name`, `dir` (varsayılan `"ltr"`).

## Nasıl çalışır

Başka klavyelerde yazılan rakamlar `allow` görmeden önce ASCII'ye çevrilir (`asciiDigits`). Yapıştırma karakter karakter
süzülür, izinli olan kalır. Değerin ortasındaki metin, geri kalan yeniden süzülmeden düzenlenir. `format` hiç sabit
karakter eklemez: görünen metin ve ham değer aynıdır.

## Örnek

```tsx
import { text } from "march/mask";
import { TextInput } from "march/ui";

// digits and dots only, four numbers at most: "192.168.0.1"
const ipv4 = text({
  allow: /[0-9.]/,
  max: 15,
  inputmode: "decimal",
  check: (v) => (v.split(".").length === 4 && v.split(".").every((n) => n !== "" && +n < 256) ? null : "Not an IPv4 address"),
});

function Server() {
  let $ip = "";
  return <TextInput aria-label="Server" bind:value={$ip} mask={ipv4} />;
}
```

## Sık yapılan hatalar

- `allow`'a çapa koymak (`/^[a-z]+$/`): her seferinde tek karakterde denenir; `/[a-z]/` yazın.
- `max`'ı görsel genişlik için kullanmak: piksel değil karakter sayar.
- `check`'in yazmayı durduracağını sanmak: yalnız hata bildirir; reddetmek için `accept` kullanın.
