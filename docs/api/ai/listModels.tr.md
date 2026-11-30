`listModels(id, key, signal?)`, bir sağlayıcıya kullanıcının anahtarıyla hangi sohbet modellerini kullanabileceğini sorar
ve model kimliklerini döndürür. Aynı anda iki iş görür: model açılır listesini tahmin yerine gerçek listeyle doldurur
ve yanlış anahtar reddedileceği için yapıştırılan anahtarın çalıştığını anlamanın en ucuz yoludur.

## Ne zaman kullanılır

- Kullanıcı sağlayıcıyı seçip anahtarı girdikten sonraki model seçici: **listModels()**.
- "Anahtarı dene" düğmesi: çağırın ve kodu `"auth"` olan `AiError`'u yakalayın.
- Anahtar henüz yokken ya da çevrimdışıyken: March'la gelen öneriler olan `provider(id).models` değerini gösterin.

## Nasıl çalışır

Sağlayıcının model listesi uç noktasını okur (anahtar başlıkta gider) ve kimlik dizilerinden oluşan bir dizi döndürür:

- Gemini'de yalnız `generateContent` destekleyen modeller tutulur; diğerlerinde her kaydın `id` değeri okunur.
- Sonra sağlayıcının `chatModel` süzgeci gömme, ses, görsel, moderasyon gibi modelleri eler.
- Anthropic listesi sağlayıcının sırasında kalır (yeniler önde); diğer listeler ada göre, sayılar sayı olarak
  karşılaştırılıp azalan sırada dizilir; yeni görünen adlar öne gelir.
- Liste uç noktası olmayan sağlayıcı 404 döner: anahtar reddedilmediği için (varsa) önerilen `provider(id).models`
  döndürülür. Aksi halde hata fırlar.
- Hatalar `chat()`'inkiler gibi `AiError`'dur (`auth`, `network`…). `signal` isteği iptal edebilir. Yerel sağlayıcılar
  (Ollama, LM Studio) boş anahtarı kabul eder.

## Örnek

```ts
import { listModels, AiError } from "march/ai";

async function loadModels(provider: string, key: string): Promise<string[]> {
  try {
    return await listModels(provider, key);          // e.g. ["claude-sonnet-5-5", …]
  } catch (e) {
    if (e instanceof AiError && e.code === "auth") return [];   // the key was refused
    throw e;
  }
}
```

## Sık yapılan hatalar

- Boş ya da kısa sonucu "erişim yok" diye okumak: OpenAI tarzı sağlayıcılarda liste hesaba bağlıdır.
- Her tuş vuruşunda çağırmak: bu bir ağ isteğidir. Anahtar kaydedilince ya da sağlayıcı değişince çağırın.
- Sağlayıcının origin'ini `connect-src`'ye eklemeyi unutmak.
