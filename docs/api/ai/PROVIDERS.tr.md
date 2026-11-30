`PROVIDERS`, `march/ai`'ın konuşabildiği yapay zekâ sağlayıcılarının yerleşik tablosudur. Her kayıt bir `AiProvider`'dır ve
bir hizmete nasıl ulaşılacağını söyler: `id`, görünen `name`, konuştuğu istek biçimi (`kind`), API'nin `base` adresi,
Content-Security-Policy'nizin izin vermesi gereken `origin`, kullanıcının anahtarı nereden alacağı ve önerilecek
modeller. Claude, ChatGPT, Gemini, DeepSeek, Kimi, Mistral, Groq, OpenRouter, Meta, Grok, Qwen, GLM, Together,
Fireworks, Cerebras, Perplexity ile kullanıcının kendi bilgisayarındaki iki programı (Ollama, LM Studio) kapsar.

## Ne zaman kullanılır

Sağlayıcı seçici yapmak, anahtarın alındığı sayfaya bağlantı göstermek ya da CSP `connect-src` listesini üretmek için
okuyun. Kimliğe göre tek kayıt için `provider(id)`, kullanıcının eklediklerini de katmak için `allProviders()`
kullanın. Bu diziye `push` yapmayın: özel sağlayıcıyı `registerProvider` ile ekleyin.

## Nasıl çalışır

Gösterim sırasına göre düz bir dizidir. `AiProvider` alanları:

- `id`, `name` — `chat()`'e `provider` olarak verdiğiniz değer ve ekranda göstereceğiniz ad.
- `kind` — `"anthropic"`, `"openai"` (çoğu sağlayıcının taklit ettiği biçim) ya da `"gemini"`.
- `base`, `origin` — API adresi ve origin'i. Kullandığınız her origin'i `connect-src`'ye ekleyin.
- `keyUrl`, `keyPrefix` — kullanıcının anahtar aldığı yer ve anahtarların başlangıcı (`keyLooksLike` / `maskKey` için ipucu).
- `models` — gerçek liste okunmadan önce gösterilecek öneriler; sağlayıcının gerçek listesini `listModels()` okur.
- `chatModel` — o listeden yalnız sohbet modellerini bırakan süzgeç (gömme, ses, görsel modelleri eler).
- `local` — Ollama ve LM Studio için true: anahtar gerekmez, programa sayfanızın origin'ine izin vermesi söylenmelidir.
- `hint` — kullanıcıya gösterilecek not (yerel sunucuda CORS nasıl açılır).

## Örnek

```ts
import { PROVIDERS } from "march/ai";

// a provider picker with a "get a key" link, and the CSP origins the page must allow
const options = PROVIDERS.map((p) => ({ value: p.id, label: p.name, help: p.local ? p.hint : p.keyUrl }));
const connectSrc = PROVIDERS.filter((p) => !p.local).map((p) => p.origin).join(" ");
console.log(options.length, connectSrc);
```

## Sık yapılan hatalar

- `models` içindeki adları tam liste sanmak: çoğu sağlayıcıda `listModels()` çalışana kadar boştur.
- Origin'i `connect-src`'ye eklememek: tarayıcı isteği engeller ve `chat()` `network` hatasıyla reddedilir.
- Kendi sağlayıcınızı diziye `push` etmek: kaydedilmez ve tanıtılmaz; `registerProvider` kullanın.
