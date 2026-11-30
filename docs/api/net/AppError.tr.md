`AppError`, March'ın tek hata biçimidir. Ağ katmanında, bir WebSocket'te, bir çizim sınırında ya da pencere hatasında ne
ters giderse gitsin bir `AppError`'a dönüştürülür; böylece hata işleme kodu bir `TypeError`, bir `Response` ya da bir
string mi aldığını tahmin etmek yerine her seferinde aynı alanları okur. `Error`'u genişletir; `instanceof Error`,
`message` ve `stack` her zamanki gibi çalışır.

## Ne zaman kullanılır

- `net` / `Api` hatasını okumak: `catch (e) { if (e instanceof AppError && e.type === "auth") … }`.
- Uygulamanın geri kalanının (hata bildirimleri, `march/errors`) anlayacağı kendi alan hatanı fırlatmak:
  `throw new AppError("Out of stock", { type: "conflict", code: "NO_STOCK" })`.
- Bir `try` içinde yakalanan bilinmeyen değeri normalleştirmek: `AppError.from(e)`.
- İptal edilen istekleri yok saymak: tipi kendin kontrol etmek yerine `isAbort(e)`.

## Alanlar

- `message` — okunabilir metin (sunucu gövdesindeki `message`, `error` ya da `title`; yoksa `HTTP 500`).
- `type` — `"network" | "offline" | "timeout" | "abort" | "http" | "auth" | "forbidden" | "notFound" | "validation" |
  "conflict" | "rateLimit" | "server" | "runtime" | "unknown"`. Açıkça verilmezse `status`'tan türetilir: 401 auth, 403
  forbidden, 404 notFound, 409 conflict, 422 validation (gövdesi alan adlandıran 400 de; aksi hâlde düz http), 429 rateLimit, 408 timeout, 5xx server, diğer statüler
  http; statü yoksa `unknown`.
- `status` — HTTP durum kodu; yanıt yoksa `0`.
- `code` — kararlı makine kodu: verdiğin `code`, yoksa `HTTP_<status>`, yoksa tipin büyük harfi (`NETWORK`).
- `severity` — `"info" | "warning" | "error" | "fatal"`: iptal için `info`, doğrulama ve çevrimdışı için `warning`, gerisi
  `error`.
- `source` — `"net" | "ws" | "window" | "promise" | "boundary" | "manual"` (varsayılan `manual`): hatayı hangi parça
  üretti.
- `retryable` — network, offline, timeout, rateLimit ve server hatalarında true (statü 501 hariç). `Net` yalnız bu true
  ve istek idempotent ise yeniden dener.
- `cause` — fırlatılan özgün değer. `context` — serbest ayrıntılar: `net` `url`, `method`, `category`, yanıt `body`'si ve
  `retryAfter` (saniye) ekler; `normalizeErrors()` `fields` ekler.

`AppError.from(e, extra?)` zaten `AppError` olan `e`'yi aynen döndürür (`extra.context`'i ezmeden birleştirir, `source`
`manual` ise ayarlar). Aksi halde yeni üretir: `AbortError` `abort`, `TimeoutError` `timeout`, `net` kaynaklı `TypeError`
`network`, diğer `Error`'lar `runtime` olur.

## Örnek

```ts
import { net, AppError, isAbort } from "march/net";

export async function save(draft: Draft) {
  try {
    return await net.post<Draft>("/api/drafts", draft);
  } catch (e) {
    if (isAbort(e)) return;                       // cancelled: not an error
    const err = AppError.from(e);
    if (err.type === "validation") {
      const fields = err.context["fields"];       // present when normalizeErrors() is installed
      showFieldErrors(fields as Record<string, string>);
    } else if (err.type === "auth") {
      redirectToLogin();
    } else {
      toast(err.message);
    }
  }
}

// Your own error, understood by the same handlers
export const outOfStock = () => new AppError("Out of stock", { type: "conflict", code: "NO_STOCK", severity: "warning" });
```

## Sık yapılan hatalar

- Ne olduğuna `e.message` karşılaştırarak karar vermek: `type`, `status` ya da `code` kullan.
- `type: "validation"`'ı yalnız HTTP 422 sanmak: gövdesi alan adlandıran 400 de buna eşlenir (alansız düz 400 `http`'dir); alan ayrıntısı gerekiyorsa `context.fields`'e bak.
- İptal için üretilen `AppError`'ın `name: "AbortError"` taşıdığını unutmak; `isAbort(e)` hem adı hem tipi kapsar.
