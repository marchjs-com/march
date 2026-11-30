`sseEvents(response)`, sunucu gönderimli olaylar (SSE) biçimindeki akışlı bir HTTP cevabını okur (yapay zekâ
sağlayıcılarının cevabı parça parça yolladığı `data: {...}` satırları) ve her olay için ayrıştırılmış bir JSON nesnesini
asenkron yineleyici olarak verir. `chat()` bunun üzerine kuruludur. Yalnız sağlayıcıyı kendiniz çağırdığınızda (araç
çağrısı, görsel gibi `chat()`'in kapsamadığı işler) ve aynı akış ayrıştırmasını istediğinizde gerekir.

## Ne zaman kullanılır

- Yerleşik ya da özel herhangi bir sağlayıcıyla düz metin sohbet: bu değil, **chat()**.
- `data:` olayları gönderen bir uç noktaya yaptığınız özel akışlı `fetch`: **sseEvents(res)**.

## Nasıl çalışır

`res.body`'yi metin olarak çözer ve boş satırlardan (hem `\n\n` hem `\r\n\r\n`) böler. Her bloktaki `data:` ile
başlayan satırlar birleştirilir, `JSON.parse` ile ayrıştırılır ve nesne verilir. Akış sunucu kapatınca ya da
`data: [DONE]` gelince biter. `data:` satırı olmayan blok (yorum ya da canlı tutma) atlanır; geçerli JSON olmayan
`data:` satırı da atlanır. Cevabın gövdesi olmalıdır ve durumunun başarılı olduğunu önce siz denetlemelisiniz: bu
fonksiyon `res.ok`'a bakmaz. `event:` adları yok sayılır; sağlayıcılar türü veriye koyduğu için verideki `type`
alanını okuyun.

## Örnek

```ts
import { sseEvents } from "march/ai";

async function streamWords(url: string, key: string, body: unknown, onWord: (s: string) => void) {
  const res = await fetch(url, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);          // sseEvents does not check this
  for await (const event of sseEvents(res)) {
    const delta = (event as { choices?: { delta?: { content?: string } }[] }).choices?.[0]?.delta?.content;
    if (delta) onWord(delta);
  }
}
```

## Sık yapılan hatalar

- Akışsız bir cevap vermek (`stream: false`): olay değil tek bir JSON gövde vardır; `res.json()` kullanın.
- Okumayı durdurmayı unutmak: akışı erken kapatmak için `for await` döngüsünden çıkın (ya da fetch'i iptal edin).
