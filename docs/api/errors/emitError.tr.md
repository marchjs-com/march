`emitError(error)`, bir `AppError`'ı, varsa, hataları toplayan tarafa verir. Alt düzey kodun (ağ katmanı, WebSocket'ler)
tüm `march/errors` modülünü **içe aktarmadan** sorun bildirebilmesini sağlayan tek yönlü borudur. Uygulama kodunda genelde
bunun yerine daha fazlasını yapan `errors.capture(e)` çağrılır (normalleştirir, tekrarları birleştirir, gösterir,
raporlar).

## Ne zaman kullanılır

- Hataları uygulamanın toplayıcısına bildirmesi ama küçük kalması gereken bir kütüphane ya da taşıyıcı yazıyorsan:
  `AppError` ve `emitError`'ı `march/errors`'tan (ya da onları dışa aktaran hafif modülden) içe aktar ve `emitError` çağır.
- Uygulama kodunda: `errors.capture(e)` kullan; her fırlatılan değeri ve ek bağlamı da kabul eder.
- Bir hatayı kendin ele alıp kimseye haber vermek istemiyorsan: çağırma.

## Nasıl çalışır

Modül özel tek bir **alıcı** (sink) fonksiyonu tutar. `emitError(e)` hatayı ona verir; alıcı kurulu değilse hiçbir şey
yapmaz. `errors.install()`, `errors.capture` çağıran bir alıcı kurar; o andan itibaren yayılan her şey normalleştirilir,
tekrarları birleştirilir, kurallarla gösterilir ve raporlanır. `install()`'dan önce (ya da `setErrorSink(null)`'dan sonra)
yayılan hatalar sessizce düşer. `emitError` hata fırlatmaz, bir şey döndürmez ve hatayı değiştirmez.

`march/net`, sonunda başarısız olan her istek için onu çağırır (istekte `report: false` yoksa); yönetilen WebSocket'ler
bağlantı beklenmedik koptuğunda `warning` önem derecesiyle çağırır.

## Parametreler

- `e` — bir `AppError`. `new AppError(message, { type, status, source, context, … })` ya da `AppError.from(herhangiBirŞey)`
  ile kur.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { AppError, emitError } from "march/errors";

// inside a small reusable helper that should not depend on how the app shows errors
export async function loadAvatar(url: string): Promise<Blob | null> {
  try {
    const r = await fetch(url);
    if (!r.ok) throw new AppError(`Avatar failed (${r.status})`, { status: r.status, source: "manual", severity: "warning" });
    return await r.blob();
  } catch (e) {
    emitError(AppError.from(e, { source: "manual", severity: "warning" }));   // the app decides what the user sees
    return null;
  }
}
```

## Sık yapılan hatalar

- `errors.install()` çalışmadan önce bir şeyin görünmesini beklemek: alıcı yoksa hata kaybolur.
- Düz bir `Error` ya da metin vermek: parametre bir `AppError`'dır; `AppError.from(e)` ile sar.
- Aynı hata için hem onu hem `errors.capture`'ı çağırmak: iki kez işlenir (toplayıcı gördüğü aynı nesneyi yok sayar ama
  ikinci bir sarılmış kopya yeniden sayılır).
