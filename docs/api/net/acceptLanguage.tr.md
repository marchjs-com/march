`acceptLanguage()`, sunucuya uygulamanın şu an hangi dili gösterdiğini söyleyen bir middleware'dir. `accept-language` istek
başlığını March'ın geçerli diline (`march/i18n`'deki `"tr"` ya da `"en-US"` gibi) ayarlar; böylece arka uç, dili her
çağrıya geçirmene gerek kalmadan çevrilmiş mesajlar, biçimlenmiş tarihler ya da yerelleştirilmiş içerikle yanıt verebilir.

## Ne zaman kullanılır

- Arka uç hata mesajlarını, etiketleri ya da içeriği dile göre yerelleştiriyorsa.
- API yanıtlarının uygulamanın dil değişimini otomatik izlemesini istiyorsan.
- Sunucu dili kullanıcı profilinden ya da çerezden belirliyorsa gerekmez.

## Parametreler ve dönüş değeri

- `lang` (isteğe bağlı): `() => string`. Varsayılan `() => locale()`; istek anında okunan reaktif March dilidir. Başka bir
  değer göndermek için kendi fonksiyonunu ver, örneğin sunucunun desteklediği bir dil (`() => locale().split("-")[0]`).
- `accept-language` adlı bir `Middleware` döndürür. `net.use(acceptLanguage())` ile ekle.

Başlığı yalnız istekte henüz yoksa doldurur (`??=`); yani `headers: { "accept-language": "de" }` veren bir çağrı kendi
değerini korur. Dil her istekte okunur; kullanıcı oturum ortasında dili değiştirirse sonraki istek bunu hemen yansıtır.
Önbelleğe alınmış yanıtlar (`cache()`) bundan dolayı yeniden getirilmez.

## Örnek

```ts
import { net, acceptLanguage, cache } from "march/net";
import { locale } from "march";

// Every request now carries the active language
net.use(acceptLanguage(), cache());

// Send only the primary subtag to a server that doesn't know regions
net.use(acceptLanguage(() => document.documentElement.lang.split("-")[0] || "en"));

// A single call can still override
net.get("/api/help", { headers: { "accept-language": "de" } });

// after this, new requests carry "tr"
locale.set("tr");
```

## Sık yapılan hatalar

- Dil başına ayrı önbellek kaydı beklemek: önbellek anahtarı yöntem + URL + sorgudur, başlık
  değil. Yanıtlar dile göre değişiyorsa dili `meta.cacheKey`'e ya da sorguya koy, ya da dil değişince `net.invalidate()`
  çağır.
- `config.headers`'ta verdiğin başlığı ezmesini beklemek: var olan başlık kazanır.
- İki kez eklemek: ikincisi etkisizdir ama gereksizdir; bir kez kur.
