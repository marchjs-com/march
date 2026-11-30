`registerProvider(id, c)` özel bir yapay zekâ sağlayıcısını `march/ai`'a tanıtır; böylece `chat()`, `listModels()`,
`provider()` ve `allProviders()` onu kimliğiyle bulur. İkinci argüman olarak `null` verirseniz sağlayıcı unutulur.
Sağlayıcılar yalnız bellekte tutulur; hiçbir şey kaydedilmez.

## Ne zaman kullanılır

- Uç noktayı kodda biliyorsanız (şirket geçidi): başlangıçta bir kez **registerProvider** çağırın.
- Kullanıcı sağlayıcıları ayarlar ekranınızdan ekliyorsa: **aiKeys(vault).addProvider()** kullanın; sağlayıcıyı kasaya
  kaydeder, tanıtır ve sonraki oturumda ayarlar okunurken kayıtlıları yeniden tanıtır. O durumda `registerProvider`'ı
  kendiniz çağırmazsınız.

## Nasıl çalışır

Bir açıklama verildiğinde `customProvider(c)` çalışır (adresi doğrular; https olmayan ya da localhost dışı http adreste
kodu `"bad"` olan `AiError` fırlatır) ve sonucu `id` altında saklar. Aynı `id` yeniden kaydedilirse eski kayıt
değişir. `null` ile kayıt silinir. `id` olarak verdiğiniz değer `chat({ provider: id })`'de kullanılandır; `c.id`
ile aynı olmak zorunda değildir ama aynı tutmak karışıklığı önler. Yerleşik kimlikler (`"openai"`…) önce aranır, bu
yüzden özel kayıt onları geçersiz kılamaz.

## Örnek

```ts
import { registerProvider, allProviders, chat } from "march/ai";

registerProvider("acme", { id: "acme", name: "Acme gateway", kind: "openai", base: "https://llm.acme.example/v1" });
console.log(allProviders().map((p) => p.id));   // [...built-in ids, "acme"]

await chat({ provider: "acme", key: "token", model: "acme-large", messages: [{ role: "user", content: "Hello" }] });
registerProvider("acme", null);                 // forget it again
```

## Sık yapılan hatalar

- Sayfa yenilenince de kalmasını beklemek: başlangıçta yeniden kaydedin ya da sağlayıcıları kalıcı tutan `aiKeys`'i
  kullanın.
- Yerleşik bir kimliği (`"openai"`) kaydetmek: yerleşik olan kazanır.
- Content-Security-Policy'nizin `connect-src` kuralına origin'i eklemeyi unutmak.
