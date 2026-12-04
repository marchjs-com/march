`AiError`, `march/ai`'ın fırlattığı tek hata sınıfıdır. Sağlayıcıya özgü, yalnız okunabilen bir ileti yerine, isteğin
neden başarısız olduğunu kullanıcının diliyle söyleyen bir `code` ve sağlayıcı cevap verdiyse HTTP `status` değeri
verir. Böylece arayüzünüz ne yapacağına karar verebilir: yeni anahtar istemek, beklemek, bakiye yüklemeyi söylemek,
yeniden denemek ya da kullanıcı Durdur'a bastığı için sessiz kalmak.

## Ne zaman kullanılır

Nadiren kendiniz oluşturursunuz; `chat()`, `listModels()` ve `aiKeys` çağrılarının etrafında yakalar ve `error.code`
değerine göre dallanırsınız. Bu hataları kendi hatalarınızdan ayırmak için `instanceof AiError` kullanın.

## Nasıl çalışır

`AiError`, `Error`'u genişletir; `name = "AiError"`, bir `code` ve bir `status` taşır:

- `"auth"` — anahtar yok ya da sağlayıcı reddetti (HTTP 401 / 403). Kullanıcıdan (yeni) anahtar isteyin.
- `"rate"` — çok fazla istek (429). Bekleyip yeniden deneyin.
- `"quota"` — hesabın bakiyesi ya da kredisi bitti (402).
- `"network"` — cevap hiç gelmedi: çevrimdışı, sunucu kapalı ya da sayfanın Content-Security-Policy'si sağlayıcının
  origin'ini (`connect-src`) engelliyor. `status` 0'dır.
- `"bad"` — istek hatalı: bilinmeyen sağlayıcı kimliği, https olmayan adres, bilinmeyen model, diğer 4xx.
- `"server"` — sağlayıcı hata verdi (5xx) ya da akışın içinde hata gönderdi.
- `"abort"` — istek `AbortSignal` ile durduruldu (Durdur düğmesi). Gerçek bir hata değildir; göstermeyin.

`retryAfter` (ms, en çok iki dakika), sağlayıcı ne kadar bekleneceğini söylediyse (`retry-after` başlığı) doludur;
`chat({ retry })` yeniden denemeden önce o kadar bekler.

`message` sağlayıcının adını ve sağlayıcının kendi metnini (300 karakterle kısaltılmış) içerir. API anahtarı iletide
asla yer almaz. Kütüphanenin kendi iletilerinin ("Stopped", "could not connect", "no API key"...) metni kaynakta `t`
etiketiyle İngilizce yazılır, bu yüzden uygulamanın diline uyar: Türkçe etkinse Türkçe olur. Sağlayıcının kendi metni geldiği
gibi aktarılır.

## Örnek

```ts
import { chat, AiError } from "march/ai";

async function send(key: string, text: string, onAuthFailed: () => void) {
  try {
    return await chat({ provider: "openai", key, model: "gpt-5", messages: [{ role: "user", content: text }] });
  } catch (e) {
    if (!(e instanceof AiError)) throw e;          // a bug of ours: let it surface
    if (e.code === "abort") return null;           // the user pressed Stop
    if (e.code === "auth") onAuthFailed();         // the key is missing or refused
    else if (e.code === "rate") console.warn("Slow down, retry in a moment");
    else console.error(e.message, e.status);
    return null;
  }
}
```

## Sık yapılan hatalar

- `abort` hatalarını başarısızlık gibi göstermek: bunlar kullanıcının kendi Durdur'udur.
- `message` metnine göre dallanmak: ifadeler değişebilir; `code` kullanın.
- `network` hatalarında `status` beklemek: hiç yanıt gelmediği için 0'dır.
