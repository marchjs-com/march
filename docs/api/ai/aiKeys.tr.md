`aiKeys(vault)` kullanıcının yapay zekâ API anahtarlarını güvenle ve düzenli tutar. Anahtarları bir `march/vault`'a
(kullanıcının açtığı şifreli depo) yazar, sağlayıcı başına birden çok anahtara izin verir ("iş", "kişisel"), hangisinin
etkin olduğunu hatırlar ve onlarla gelen tercihleri de saklar: varsayılan sağlayıcı, sağlayıcı başına model, kullanıcının
onayı ve kullanıcının eklediği sağlayıcılar. Arayüzünüz `chat()`'e verilecek anahtarı ondan ister.

## Ne zaman kullanılır

- Kullanıcının anahtar yapıştırdığı bir ayarlar ekranı: **aiKeys**.
- Sunucu tarafı bir betikteki sabit tek anahtar: bu değil; buradaki anahtarlar tarayıcıda kullanıcının kendi kasasındadır.
- Sağlayıcı listesi ve anahtar biçimleri: `PROVIDERS`, `keyLooksLike`, `maskKey`.

## Nasıl çalışır

`aiKeys(vault)` açılmış bir kasa alır ve asenkron yöntemlerden oluşan bir nesne döndürür. Siz bir yöntem çağırana kadar
hiçbir şey okunmaz. Her anahtar etiketi ve eklenme zamanıyla `ai:key:<sağlayıcı>:<id>` olarak saklanır; tercihler
`ai:settings` kaydındadır. İlk sürümün kaydettiği anahtarlar (`ai:key:<sağlayıcı>`, sağlayıcı başına bir) ilk okumada
yeni biçime taşınır.

- `list(provider?)` — anahtarlar (`{ id, provider, label, key, added }`), sağlayıcıların sırasıyla, eskisi önde.
- `add(provider, key, label?)` — anahtarı kaydeder (sağlayıcı kimliği var olmalı, yoksa `AiError("bad")` fırlar).
  Sağlayıcının ilk anahtarı etkin olur; ilk anahtar aynı zamanda varsayılan sağlayıcıyı da belirler.
- `rename(id, label)`, `remove(id)` — `remove` sağlayıcının sıradaki anahtarını etkin yapar; son anahtar gidince
  varsayılan sağlayıcıyı anahtarı olan başka birine kaydırır.
- `activate(id)` — sağlayıcının bundan sonra kullanacağı anahtar.
- `get(provider)` — etkin anahtarın metni (ya da sağlayıcının ilk anahtarı); yoksa `undefined`. `chat()`'e verdiğiniz
  değer budur.
- `configured()` — en az bir anahtarı olan sağlayıcılar.
- `settings()` / `saveSettings(partial)` — `{ provider?, models, consent, active, custom? }`; `saveSettings` birleştirir.
- `addProvider({ name, kind, base })` / `removeProvider(id)` — kullanıcının kendi sağlayıcıları (`base` https ya da
  localhost'ta http olmalı); `removeProvider` anahtarlarını da siler. Ayarlar okunur okunmaz `chat()` için kaydedilirler.

## Örnek

```ts
import { aiKeys, chat, keyLooksLike, maskKey } from "march/ai";
import type { Vault } from "march/vault";

async function saveAndAsk(vault: Vault, pasted: string) {
  const keys = aiKeys(vault);                         // the vault must be unlocked
  const other = keyLooksLike(pasted);                 // "anthropic" when it starts with sk-ant-
  if (other && other !== "anthropic") console.warn(`This looks like a ${other} key`);
  const saved = await keys.add("anthropic", pasted, "work");
  console.log("saved", maskKey(saved.key));           // sk-a••••…  never print the whole key

  const key = await keys.get("anthropic");            // the active key of that provider
  if (!key) return;
  const r = await chat({ provider: "anthropic", key, model: "claude-sonnet-5-5", messages: [{ role: "user", content: "Hi" }] });
  return r.text;
}
```

## Sık yapılan hatalar

- Kilitli bir kasa vermek: kullanıcı açana kadar okuma ve yazmalar başarısız olur.
- `AiKey.key` değerini arayüzde göstermek: `maskKey(key)` kullanın.
- Bu oturumda henüz hiçbir `aiKeys` yöntemi çalışmadan özel bir sağlayıcı kimliğiyle `chat()` çağırmak: kayıtlı özel
  sağlayıcılar ayarlar okunurken tanıtılır; önce `keys.settings()` (ya da `get`) çağırın.
- Anahtar yokken `get`'in hata fırlatmasını beklemek: `undefined` döndürür.
