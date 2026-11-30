`provider(id)`, bir yapay zekâ sağlayıcısını kimliğiyle bulur ve eksiksiz tanımını (`AiProvider`) döndürür: API adresi,
CSP'nizin izin vermesi gereken origin, istek biçimi, kullanıcının anahtarı nereden alacağı ve önerilen modeller.
`chat()` ve `listModels()` adını verdiğiniz hizmeti böyle bulur; aynı bilgileri kendi arayüzünüz için de okuyabilirsiniz.

## Ne zaman kullanılır

- Elinizde bir kimlik (`"anthropic"`, özel bir kimlik) var ve `name`, `keyUrl`, `origin`, `local`, `hint` istiyorsunuz:
  **provider(id)**.
- Hepsini istiyorsanız: `allProviders()` (yerleşik tablo için `PROVIDERS`).
- Kimliğin var olduğundan emin değilseniz: çağrıyı `try/catch` ile sarın ya da `allProviders()` içinde kendiniz arayın.

## Nasıl çalışır

Önce yerleşik tabloda, sonra `registerProvider` ile kaydedilen (ya da `aiKeys`'in yüklediği) özel sağlayıcılarda aranır.
Kopya değil kaydın kendisini döndürür; salt okunur kabul edin. Bilinmeyen kimlik kodu `"bad"` olan bir `AiError`
fırlatır, ileti `march/ai: no provider "<id>"`dır; asla `undefined` dönmez.

## Örnek

```ts
import { provider, AiError } from "march/ai";

function keyHelp(id: string): string {
  try {
    const p = provider(id);
    return p.local ? p.hint ?? "Runs on this computer" : `Create a key at ${p.keyUrl}`;
  } catch (e) {
    if (e instanceof AiError) return "Unknown provider";   // a stale id from saved settings
    throw e;
  }
}
console.log(keyHelp("anthropic"));   // "Create a key at https://console.anthropic.com/settings/keys"
```

## Sık yapılan hatalar

- Sonucu `undefined` için denetlemek: bunun yerine hata fırlatır.
- Dönen nesnenin alanlarını değiştirmek: bu paylaşılan tablo kaydıdır, sonraki her `chat()` değişikliği görür.
- Özel bir kimliği kaydedilmeden önce (`registerProvider` ya da ilk `aiKeys` çağrısından önce) aramak: hata fırlatır.
