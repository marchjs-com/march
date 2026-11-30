`parseBody(text, type)`, bir yanıtın metnini `net`'ten aldığın `data`'ya çevirir. Bilerek hoşgörülüdür: boş gövde `null`
olur, ayrıştırılamayan JSON fırlatmak yerine metin olarak döner ve `"none"` tipi gövdeyi atar. `HttpTransport` ve
`SseTransport` kullanır; yalnız kendi taşıyıcını yazarken ihtiyacın olur.

## Parametreler ve dönüş değeri

- `text` — ham gövde metni.
- `type` — isteğin `responseType`'ı:
  - `"none"` metin ne olursa olsun `null` döndürür.
  - `"text"` metni olduğu gibi döndürür.
  - diğer her şey (`"json"`, varsayılan) `JSON.parse` dener. Boş dize `null` verir. Ayrıştırma başarısız olursa özgün metin
    döner.
- `unknown` döndürür. (`"blob"` bu fonksiyondan önce taşıyıcıda işlenir; buraya ulaşmaz.)

Hatalar için not: başarısız bir yanıtta (`ok` false) `HttpTransport` her zaman `"json"` olarak ayrıştırır; böylece bir hata
sayfası ya da JSON hata gövdesi `AppError.context.body` içinde nesne (ya da metin) olur.

## Örnek

```ts
import { parseBody } from "march/net";

parseBody('{"id":7}', "json");        // { id: 7 }
parseBody("", "json");                 // null  (e.g. 204 No Content)
parseBody("<html>Oops</html>", "json");// "<html>Oops</html>"  (not JSON: stays text)
parseBody('{"id":7}', "text");         // '{"id":7}'
parseBody('{"id":7}', "none");         // null

// In a custom transport
export async function readOnce(r: Response, type: "json" | "text" | "none") {
  return parseBody(await r.text(), type);
}
```

## Sık yapılan hatalar

- JSON yanıtın her zaman nesne vereceğini varsaymak: tipi kontrol et; kötü bir sunucu HTML gönderebilir ve dize alırsın.
- `parseBody`'nin geçersiz JSON'da fırlatmasını beklemek: asla fırlatmaz.
- `"blob"` vermek: burada `"json"` gibi işlenir; blob'ları çağırmadan önce `r.blob()` ile oku.
