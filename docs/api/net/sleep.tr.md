`sleep(ms, signal?)`, `ms` milisaniye sonra çözülen ve bir `AbortSignal` iptal edildiğinde hemen reddedilen bir söz
(promise) döndürür. March onu yeniden deneme bekleyişlerinde ve mock sağlayıcının sahte gecikmesinde kullanır; iptal
edilebilir bir bekleme istediğin her yerde sen de kullanabilirsin.

## Ne zaman kullanılır

- Kendi yoklama (polling) ya da yeniden deneme döngünün adımları arasında beklemek; kullanıcı sayfadan çıkınca da
  döngüden çıkabilmek için.
- Kısa gecikme isteyen testler ve demolar.
- Beklemeyi iptal edecek bir şey yoksa düz `setTimeout` yeterlidir. `sleep`, isteğinden ya da bileşeninden uzun
  yaşamaması gereken beklemeler içindir.

## Nasıl çalışır

Bir zamanlayıcı başlatır, tetiklenince çözülür. `signal` verilmiş ve zaten iptal edilmişse söz hemen reddedilir; sonradan
iptal edilirse zamanlayıcı temizlenir ve söz reddedilir. Ret nedeni `abort` türünde, adı `AbortError` olan bir
`AppError`'dır; bu yüzden `isAbort(hata)` doğrudur ve March'ın hata toplayıcısı onu "başarısızlık değil" sayar.

## Parametreler

- `ms` — bekleme süresi, milisaniye.
- `signal` — beklemeyi iptal eden isteğe bağlı `AbortSignal`. Bir ara katmanın içinde `ctx.signal` kullan; bu sinyal
  `policy: "latest"` ile başka bir istek bunun yerini aldığında ve zaman aşımında da tetiklenir.

## Dönüş değeri

`Promise<void>`.

## Örnek

```ts
import { net, sleep, isAbort } from "march/net";

// poll a job every second until it finishes; stop quietly when cancelled
async function waitForJob(id: string, signal: AbortSignal): Promise<unknown> {
  for (;;) {
    const job = await net.get<{ status: string; result?: unknown }>(`/api/jobs/${id}`, { signal, category: "jobs" });
    if (job.status !== "pending") return job.result;
    try { await sleep(1000, signal); } catch (e) { if (isAbort(e)) return undefined; throw e; }
  }
}
```

## Sık yapılan hatalar

- Reddi yakalamamak: sinyal iptal edilince `await sleep(...)` hata fırlatır; `isAbort(e)` ile bak ve sessizce çık.
- Saniye vermek: birim milisaniyedir (`sleep(1000)` bir saniyedir).
- Bir şeyin olmasını sabit bir `sleep` ile beklemek: süreyi tahmin etmek yerine olayı ya da sinyali bekle.
