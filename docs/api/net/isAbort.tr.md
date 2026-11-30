`isAbort(e)` tek bir soruyu yanıtlar: "bu başarısızlık yalnızca bir iptal miydi?" `name === "AbortError"` olan hata için
(`fetch` ve `AbortController`'ın fırlattığı) ya da `type === "abort"` olan hata için (March'ın `AppError`'ının iptal
edilen, daha yeni bir `latest` isteği ile değiştirilen ya da `net.cancel()` / `net.abortAll()` ile durdurulan istek için
kullandığı) `true` döndürür. Her değeri kabul eder (`null` ve hata olmayanlar dahil) ve asla fırlatmaz.

## Ne zaman kullanılır

İptal bir arayüzün olağan parçasıdır (kullanıcı başka bir harf yazdı, sayfadan çıktı, İptal'e bastı); bu yüzden hata
bildirimi göstermemeli ve başarısızlık sayılmamalıdır. `net` çağrılarının çevresindeki her `catch`'in başına `isAbort`
koy. `Net`'in kendisi de bunu kullanır: iptaller `net:error` yerine `net:abort` tetikler, yeniden denenmez ve
`march/errors`'a gönderilmez.

## Parametreler ve dönüş değeri

- `e` — herhangi bir değer (`unknown`).
- `boolean` döndürür.

## Örnek

```ts
import { net, isAbort } from "march/net";

let $results: string[] = [];
let $error = "";

export async function search(q: string) {
  try {
    // "latest": a newer search in the same category aborts this one
    $results = await net.get<string[]>("/api/search", { query: { q }, category: "search", policy: "latest" });
    $error = "";
  } catch (e) {
    if (isAbort(e)) return;          // replaced by a newer search: keep the current state
    $error = (e as Error).message;
  }
}
```

## Sık yapılan hatalar

- Yalnız `e.name === "AbortError"` kontrol etmek: March'ın kendi iptalleri `abort` tipinde `AppError`'dır (`name`'i de
  `AbortError` yapılır, ama özel bir hatada yalnız tip olabilir); `isAbort` ikisine de bakar.
- "İptal olabilir" diye her hatayı yutmak: `isAbort`'u çağır, diğerlerini yeniden fırlat ya da işle.
