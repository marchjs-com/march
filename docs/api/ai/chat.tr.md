`chat()` bir konuşmayı doğrudan tarayıcıdan bir yapay zekâ sağlayıcısına gönderir, cevabı parça parça akıtır ve bitince
tüm metinle kullanılan token sayısını döndürür. Araya sizin sunucunuz girmez: istek kullanıcının sayfasından sağlayıcıya
(Anthropic, OpenAI, Gemini, DeepSeek, kullanıcının kendi bilgisayarındaki Ollama…) kullanıcının kendi API anahtarıyla
gider, yani faturayı kullanıcının hesabı öder. Tek fonksiyon bütün sağlayıcıları kapsar; istek biçimini (Anthropic
Messages, OpenAI chat completions ya da Gemini) `PROVIDERS` içindeki sağlayıcı kaydından seçer.

## Ne zaman kullanılır

- Sohbet kutusu, "bunu açıkla" düğmesi gibi bir modelin cevabına ihtiyaç duyan her özellik: **chat()**.
- Kullanıcının anahtarlarını güvenle saklamak ve birden çok anahtar arasında seçmek: **aiKeys(vault)** kullanın,
  `await keys.get(id)` değerini `key` olarak verin.
- Kullanıcının anahtarıyla hangi modellerin kullanılabildiğini göstermek: **listModels()**.
- Hazır olmayan bir sağlayıcı: **customProvider / registerProvider** ile tanımlayın, sonra kimliğini burada kullanın.
- Modelin uygulamanızın işlevlerini çağırmasını ya da sabit bir biçimde cevap vermesini istemek: tek istek için burada
  `tools` / `output`; bütün döngü için (çağrıları çalıştırmak, kullanıcıya önce sormak, kayda geçirmek, sonuçları
  geri göndermek) march/ai/agent içindeki **runAgent / createAgent** kullanın.

## Nasıl çalışır

`chat` her çağrıda bir kez çalışır ve bir söz (promise) döndürür. Sağlayıcıyı bulur (`provider(id)`; bilinmeyen kimlik
`"bad"` kodlu bir `AiError` fırlatır), isteği kurar, `fetch` ile gönderir (çerezsiz, referrer'sız, önbelleksiz) ve
sunucudan gelen olay akışını (SSE) okur. Anahtar URL'ye değil başlığa konur ve hata iletilerinde asla yer almaz.

- `onText(delta, text)` cevabın her parçasında çağrılır: `delta` yeni gelen parça, `text` şimdiye kadarki cevaptır.
  `text`'i bir sinyale yazarsanız arayüz akışı izler.
- Akış bitince söz `{ text, usage, model, stop }` ile çözülür. `usage.input` okunan tüm token'lar (önbellekten gelen
  dahil), `usage.output` yazılanlar, `usage.cached` (yalnız sağlayıcı bildirirse) sağlayıcının prompt önbelleğinden
  okunan, daha ucuz kısımdır. `model` sağlayıcının kullandığını söylediği model, `stop` sağlayıcının bitiş nedenidir.
- `cache` (varsayılan true) `system` metnini Anthropic'in prompt önbelleği için işaretler; diğer sağlayıcılar
  tekrarlanan önekleri kendiliğinden önbellekler. Uzun ve değişmeyen bir sistem metni ilk gönderimden sonra yaklaşık
  onda birine mal olur.
- Hatalar `AiError` olarak gelir: `auth` (anahtar yok ya da reddedildi), `rate`, `quota`, `network`, `bad`, `server`,
  `abort`. Anahtar yoksa istek atılmadan `auth` fırlar; yerel sağlayıcılar (Ollama, LM Studio) anahtar istemez.
- İstek, yanıt başlıkları gelene kadar genel yükleme dinleyicisine (`onLoad`) bildirilir.
- `tools` verilirse model metin yerine (ya da metnin yanında) çağrı isteyebilir: çağrılar `toolCalls` içinde
  `{ id, name, input }` olarak gelir (JSON'u okunamadıysa `bad: true`), her sağlayıcının biçiminde aynıdır. `message`
  modelin çağrılarıyla birlikte turudur: onu `messages` listesine ekleyin, ardından her çağrı için bir
  `{ type: "tool_result", id, name, content }` parçası taşıyan bir kullanıcı turu ekleyip yeniden gönderin. chat() hiçbir
  aracı kendisi çalıştırmaz.
- `output` (bir JSON Schema) verilirse model biçimi "answer" adlı bir araçla doldurur ve değer `data` içinde gelir.
- `retry`, istek sınırı, sağlayıcı hatası ya da kopan bağlantıdan sonra yeniden dener; yalnız cevabın hiçbir parçası
  gelmemişse (yarım akan cevap asla iki kez gönderilmez). Bekleme her seferinde ikiye katlanır; sağlayıcının `retry-after`
  değeri önceliklidir.

## Parametreler

Tek bir nesne, `ChatRequest`:

- `provider` — sağlayıcı kimliği: `"anthropic"`, `"openai"`, `"gemini"`… (bkz. `PROVIDERS`) ya da kayıtlı özel kimlik.
- `key` — API anahtarı. Yerel sağlayıcılar için `""`.
- `model` — model kimliği, örneğin `"claude-sonnet-5-5"`. `PROVIDERS[i].models` öneri listesidir, gerçek listeyi
  `listModels()` okur.
- `system` — modele talimatlar; konuşmadan ayrı gönderilir.
- `messages` — konuşma: `{ role: "user" | "assistant", content }[]`, en eskisi başta; `content` bir metin ya da parça
  listesidir (`{ type: "text" }`, `{ type: "tool_call" }`, `{ type: "tool_result" }`). Geçmişin tamamını her seferinde
  gönderin; sağlayıcılar durum tutmaz.
- `maxTokens` — en uzun cevap, token olarak. Varsayılan 4096.
- `temperature` — rastgelelik; yalnız verirseniz iletilir.
- `cache` — yukarıya bakın. Varsayılan true.
- `signal` — bir `AbortSignal`; iptal edilirse söz kodu `"abort"` olan bir `AiError` ile reddedilir.
- `onText` — akış geri çağrısı.
- `tools` — `{ name, title?, description?, inputSchema? }[]`: modelin çağırabileceği araçlar (bir MCP aracı tanımının
  biçimi; ad 1–64 harf, rakam, _ ya da - olur). `toolChoice` — `"auto"` (varsayılan), `"any"`, `"none"` ya da `{ name }`.
- `output` — son cevabın uyması gereken bir JSON Schema (march/ai/tools › `toJsonSchema` bir March şemasından üretir).
- `retry` — deneme sayısı ya da `{ attempts, delay, on }` (varsayılan yok); her denemeden önce `onRetry(error, attempt)` çağrılır.

## Dönüş değeri

`Promise<ChatResult>`: `{ text, usage: { input, output, cached? }, model, stop?, toolCalls, data?, message }`.

## Örnek

```tsx
import { chat, AiError } from "march/ai";

function Ask(props: { apiKey: string }) {
  let $answer = "";
  let $busy = false;
  let $error = "";
  let stop: AbortController | null = null;

  const ask = async () => {
    stop = new AbortController();
    $busy = true; $answer = ""; $error = "";
    try {
      const r = await chat({
        provider: "anthropic",
        key: props.apiKey,
        model: "claude-sonnet-5-5",
        system: "Answer in one short paragraph.",
        messages: [{ role: "user", content: "What is a signal?" }],
        signal: stop.signal,
        // each piece as it arrives: the answer so far goes into the signal
        onText: (_delta, text) => { $answer = text; },
      });
      console.log(`${r.usage.input} tokens in, ${r.usage.output} out`);
    } catch (e) {
      if (e instanceof AiError && e.code !== "abort") $error = e.message;
    } finally { $busy = false; }
  };

  return <div>
    <button on:click={ask} disabled={$busy}>Ask</button>
    <button on:click={() => stop?.abort()} disabled={!$busy}>Stop</button>
    <p>{$answer}</p>
    <If when={$error}><p role="alert">{$error}</p></If>
  </div>;
}
```

## Sık yapılan hatalar

- Yalnız son mesajı göndermek: sağlayıcı hiçbir şey hatırlamaz; cevabı `messages` listesine ekleyip bir sonraki
  seferde konuşmanın tamamını gönderin.
- Content-Security-Policy'yi unutmak: sayfanın `connect-src` kuralı sağlayıcının origin'ine (`PROVIDERS[i].origin`)
  izin vermelidir, yoksa istek origin'i anan bir `network` hatasıyla düşer.
- Anahtarı kendi kaynak kodunuza ya da düz metin `localStorage`'a koymak: anahtarları `aiKeys` ile bir kasada tutun.
- Ollama ve LM Studio sayfanızın origin'ine izin vermelidir (CORS); nasıl yapılacağını sağlayıcının `hint` alanı söyler.
- `text` zaten şimdiye kadarki cevapken `delta`'ları kendiniz birleştirmek.
- Bir araç çağrısını denetlemeden çalıştırmak: modelin girdisine güvenilmez. runAgent girdiyi şemaya ve izne (`can`)
  göre denetler, tehlikeli bir eylemden önce kullanıcıya sorar; çağrıları kendiniz çalıştırıyorsanız siz de aynısını yapın.

```ts
// one tool call by hand (runAgent does this loop for you)
const tools = [{ name: "add_task", description: "Adds a task", inputSchema: { type: "object", properties: { title: { type: "string" } }, required: ["title"] } }];
const r = await chat({ provider, key, model, tools, messages });
if (r.toolCalls.length) {
  const results = r.toolCalls.map((c) => ({ type: "tool_result" as const, id: c.id, name: c.name, content: addTask(String(c.input.title)) }));
  const next = await chat({ provider, key, model, tools, messages: [...messages, r.message, { role: "user", content: results }] });
}
```
