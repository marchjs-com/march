`keyLooksLike(key)`, yapıştırılan bir API anahtarının hangi sağlayıcıya ait olduğunu başlangıcına bakarak tahmin eder;
böylece kaydetmeden önce kullanıcıyı uyarabilirsiniz: "bu bir OpenRouter anahtarına benziyor ama Claude'u seçtiniz".
Bir sağlayıcı kimliği döndürür, ayırt edemezse `null` verir.

## Ne zaman kullanılır

- Ayar formundaki anahtar alanı: cevabı kullanıcının seçtiği sağlayıcıyla karşılaştırın, uyuşmazsa ipucu gösterin.
- Geçerlilik denetimi değildir: bir anahtarın çalıştığının tek kanıtı bir çağrıdır, örneğin reddedilen anahtarda `auth`
  fırlatan `listModels(id, key)`.

## Nasıl çalışır

Anahtar kırpılır ve şu sağlayıcıların `keyPrefix` değerleriyle bu sırayla karşılaştırılır: `anthropic` (`sk-ant-`),
`openrouter` (`sk-or-`), `groq` (`gsk_`), `gemini` (`AIza`), `xai` (`xai-`), `perplexity` (`pplx-`), `fireworks`
(`fw_`), `cerebras` (`csk-`). İlk eşleşen kazanır; daha belirgin olan `sk-ant-` ve `sk-or-` bu yüzden öndedir. Yalın `sk-`
anahtarları (OpenAI, DeepSeek, Moonshot, Qwen) ve öneki olmayan sağlayıcılar tanınmaz, `null` döner. Ağdan hiçbir şey
okumaz, anahtarı saklamaz.

## Örnek

```ts
import { keyLooksLike } from "march/ai";

function checkPaste(selected: string, pasted: string): string | null {
  const guess = keyLooksLike(pasted);                  // "anthropic", "groq"… or null
  return guess && guess !== selected ? `This looks like a ${guess} key.` : null;
}
console.log(checkPaste("openai", "sk-ant-api03-abc"));  // "This looks like a anthropic key."
console.log(checkPaste("openai", "sk-proj-abc"));       // null: sk- alone is ambiguous
```

## Sık yapılan hatalar

- `null`'ı "geçersiz" saymak: yalnızca "bilinmiyor" demektir.
- Tahmin farklı diye kullanıcıyı engellemek: ipucu gösterin; bir geçit ya da vekil sunucu herhangi bir anahtar biçimi
  kullanabilir.
