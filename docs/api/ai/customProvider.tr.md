`customProvider(c)`, kendi yapay zekâ uç noktanızı anlatan küçük `{ id, name, kind, base }` nesnesini, `chat()` ve
`listModels()`'in kullanabileceği eksiksiz bir `AiProvider`'a çevirir. `PROVIDERS` içinde olmayan hizmetler içindir:
şirket geçidi, kendi kurduğunuz model sunucusu, OpenAI biçimini taklit eden yeni bir sağlayıcı.

## Ne zaman kullanılır

- Yalnız sağlayıcı nesnesini istiyorsanız (incelemek ya da taşımak için): **customProvider()**.
- `chat({ provider: id })`'nin onu kimliğiyle bulmasını istiyorsanız: **registerProvider(id, c)** çağırın (bu fonksiyonu
  kendisi çağırır).
- Kullanıcı ayarlar ekranında sağlayıcı ekliyor ve kaydedilsin istiyorsanız: **aiKeys(vault).addProvider()**.

## Nasıl çalışır

`base` adresi `endpointOf` ile denetlenir: `https://…` (ya da localhost, 127.0.0.1, `[::1]` üzerinde `http://`) olmalı,
kullanıcı adı, parola, sorgu ya da hash içermemelidir. Geçersiz adres kodu `"bad"` olan bir `AiError` fırlatır.
Geçerli adres temizlenir (sondaki eğik çizgiler atılır) ve sonuç şunları alır:

- adresten türetilen `origin` (CSP `connect-src`'nizin izin vermesi gereken değer) ve localhost için `local` true,
- boş bir `keyUrl` ve önerilen model yok (`listModels()` kullanın),
- gömme, ses, görsel ve moderasyon modellerini eleyen bir `chatModel` süzgeci.

`kind`, `chat()`'e sunucunun hangi istek biçimini konuştuğunu söyler: yaygın chat-completions biçimi için `"openai"`,
ayrıca `"anthropic"` ya da `"gemini"`.

## Örnek

```ts
import { customProvider, registerProvider, chat } from "march/ai";

const gateway = { id: "acme", name: "Acme gateway", kind: "openai" as const, base: "https://llm.acme.example/v1" };
console.log(customProvider(gateway).origin);   // "https://llm.acme.example"  (add it to connect-src)

registerProvider(gateway.id, gateway);         // now chat() knows the id
await chat({ provider: "acme", key: "…", model: "acme-large", messages: [{ role: "user", content: "Hi" }] });
```

## Sık yapılan hatalar

- Gerçek bir sunucuda `http://` adres: reddedilir, çünkü anahtar şifresiz yolculuk ederdi.
- İçinde `?key=…` bulunan bir base: reddedilir; anahtarlar başlıkta gider, URL'de asla.
- `customProvider`'ın kaydı da yapmasını beklemek: yalnızca nesneyi kurar.
