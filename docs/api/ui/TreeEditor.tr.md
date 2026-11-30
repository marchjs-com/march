`TreeEditor`, kişinin herhangi bir JSON değerini metin bloğu yerine açılıp kapanan bir ağaç olarak düzenlemesini sağlar.
Her nesne, liste ve değer bir satırdır: anahtarları yeniden adlandırır, değerleri yerinde değiştirir, true / false'u anahtarla
çevirir, bir değeri başka türe dönüştürür, satır ekler, çoğaltır, silersin; arar ve geri alırsın. Bir JSON Schema verirsen
kuralı bozan satırlar gerekçesiyle işaretlenir. Bir değeri (nesne, liste, sayı…) bağlarsın ve her düzenlemeden sonra yeni
değer alırsın.

## Ne zaman kullanılır

- İnsanların elle JSON yazmadan düzenlemesi gereken ayar, yapılandırma ya da form tanımı nesnesi.
- Verinin yanında alan düzeyinde doğrulama iletileri istiyorsun.
- JSON büyük bir metinse ve insanlar yapıştırıp karşılaştırıyorsa **JsonEditor** (metin görünümü; aynı iletileri gösterir).
  Ağacı salt okunur göstermek için `readonly` ver.
- Bilinen alanlardan oluşan sabit bir biçim için girdilerle normal bir form kur; ağaç, sonu açık yapılar içindir.

## Nasıl çalışır

Değer düz JSON'dur ve asla değiştirilmez: her düzenleme `updateAt`, `removeAt`, `insertAfter` ve diğer yol yardımcılarıyla yeni
bir değer kurar ve onu `bind:value` / `onChange` üzerinden geri yazar. Kodundaki sinyaller böylece her eylem için tek temiz
bir değişiklik görür.

- Ağaç satırlara düzleştirilir. Satırlar anahtarlıdır; bir düzenleme yalnız dokunduğu satırları yeniden çizer, true / false
  anahtarı yerinde döner.
- Satırlar JSON pointer'larıyla (`pointer`) adreslenir. İlk `expand` düzey açık başlar; kişi gerisini açıp kapatır ve editör bunu hatırlar.
- Her satır şunu gösterir: anahtar (nesnede yeniden adlandırmak için çift tıkla, listede indeks), tür rozeti ve değer (metin ya da
  sayıyı düzenlemek için çift tıkla; true / false için anahtar; kaplar için "3 items" ya da "2 fields"). Rozet, türü `convert`
  ile değiştiren bir menü açar; korunabilen korunur (`"42"` `42` olur). Sayı olmayan sayı alanı, boş ya da dolu bir anahtar
  reddedilir ve satır yanıp söner.
- Doğrulama her değişiklikte çalışır: `schema` `validateJson` ile, artı senin `validate`'in. Sorunlar satırın altında görünür,
  çubuk "Valid" ya da "N problems" gösterir, `onValidate` listeyi alır.
- Arama, eşleşen anahtar ve değerlere (büyük/küçük harf ve aksan gözetmeden) süzer, üst öğelerini gösterir ve her şeyi açar.
- Her düzenleme editörün kendi geri al geçmişinin bir adımıdır. Geri al'ı başka editörlerle paylaşmak için kendi
  geçmişini ver.
- `readonly` ya da `disabled` iken hiçbir şey düzenlenemez; eylemler ve geri al düğmeleri gizlenir.

## Prop'lar

- `value` / `bind:value` — herhangi bir JSON değeri. Varsayılan `null`: dönüştürebileceğin tek bir `null` satırı; insanlar girdi
  ekleyecekse `{}` ya da `[]` ile başla. `onChange(next)` her düzenlemede çalışır.
- `schema` — desteklenen JSON Schema alt kümesi: `type`, `properties`, `required`, `additionalProperties`, `items`,
  `minItems`, `maxItems`, `enum`, `minimum`, `maximum`, `minLength`, `maxLength`, `pattern`, `format`. `description`
  değerin ipucu olur.
- `validate` — `(value) => JsonError[]`: ek denetimler, her biri `{ path, message }`. `onValidate(errors)` her sonucu alır.
- `expand` — kaç düzeyin açık başlayacağı, varsayılan `2`.
- `search` — arama kutusu, varsayılan `true`. `status` — Valid / sorun rozeti, varsayılan `true`. `typeBadges` — satırlardaki tür
  rozeti, varsayılan `true` (T tuşu yine de tür menüsünü açar).
- `history` — `true` (varsayılan) kendi geri al geçmişini kullanır, `false` geri al'ı kapatır, bir `UndoStack` ortak geçmiş paylaşır.
- `actions` — `true` (varsayılan: ekle, çoğalt, sil), `false`, ya da tutulacakların listesi, örneğin `["add", "delete"]`.
  Tuşlar buna uyar.
- `label` — ağacın erişilebilir adı ve kök satırın adı (varsayılan "root"). `labels` — kendi metinlerin (`root`, `search`,
  `valid`, `problems(n)`, `noMatches`, `undo`, `redo`, `key`, `valueName(key)`, `emptyText`, `items(n)`, `fields(n)`,
  `addInside`, `addAfter`, `duplicate`, `delete`, `changeType`, `typeOf(kind)`, `kinds`).
- `disabled`, `readonly`, `class` (sarmalayıcıya).

## Örnek

```tsx
import { Button, TreeEditor, type JsonSchema } from "march/ui";

const schema: JsonSchema = {
  type: "object",
  required: ["name"],
  properties: {
    name: { type: "string", minLength: 1, description: "Shown in the header" },
    retries: { type: "integer", minimum: 0, maximum: 10 },
    servers: { type: "array", items: { type: "string", format: "uri" } },
  },
};

function ConfigPage() {
  let $config: unknown = { name: "", retries: 3, servers: ["https://a.example"] };
  let $problems = 0;

  return <div>
    <TreeEditor
      bind:value={$config}
      schema={schema}
      label="App config"
      expand={1}
      onValidate={(errors) => { $problems = errors.length; }}
    />
    <Button variant="primary" disabled={$problems > 0} on:click={() => save($config)}>Save</Button>
  </div>;
}
declare function save(v: unknown): void;
```

## Erişilebilirlik ve klavye

Ağaç `tree` rolündedir; her satır bir `treeitem`'dir (düzey, açık ve seçili durumuyla) ve tek bir Tab durağı vardır; odak
içeride oklarla hareket eder. Yukarı, Aşağı, Home, End gezer; Sağ açar ya da içine girer, Sol kapatır ya da üst öğeye gider
(sağdan sola düzenlerde ayna); Enter değeri düzenler, true / false'u çevirir ya da kabı açar; F2 anahtarı yeniden adlandırır;
T tür menüsünü açar; + ya da Insert ekler; Delete siler; Ctrl+Z ve Ctrl+Shift+Z geri alır ve yineler. Geçersiz satırların
`aria-invalid`'i ve açıklama olarak iletisi vardır; durum canlı bir bölgedir.

## Sık yapılan hatalar

- Verdiğin nesneyi değiştirmek (`config.name = "x"`): editör bunu görmez. Yeni bir değer ata.
- Şemanın standardın tamamını kapsayacağını beklemek: `$ref`, `oneOf`, `allOf` yok sayılır.
- Geçerli görünen sonucu sunucu için güvenli saymak: sunucuda da doğrula.
- Varsayılan `null` ile başlayıp "ekle"nin neden bir şey yapmadığını merak etmek: kök `null` satırının içine eklenecek bir şey
  yoktur; `{}` ya da `[]` ile başla.
