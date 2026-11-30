`parseArgs(words, args?, options?)`, **bir komut satırının sözcüklerini komutun tanımına göre okur**: türleri, seçenekleri
ve zorunlu değerleri denetler, varsayılanları doldurur ve adlandırılmış argümanlar ile seçenekler döndürür. `Terminal` bir
komutu çalıştırmadan önce bunu kullanır; komutları test etmek ya da başka bir komut satırı kurmak için sen doğrudan
kullanırsın.

## Ne zaman kullanılır

- Bir `Terminal` için komut tanımı yazıyor ve bir satırın nasıl okunduğunu terminalsiz test etmek istiyorsan.
- Kendi komut arayüzünü (argümanlı, uygulama içi bir palet) kuruyor ve aynı kuralları istiyorsan.
- Normal bir `Terminal` komutunun içinde çağırmazsın: işleyici sonucu zaten ilk argüman olarak alır.

## Nasıl çalışır

Sözcükler `tokenizeCommand`'dan gelir. Her sözcük şu sırayla okunur:

1. **`--`** seçenek okumayı bitirir: sonrasındaki her şey tireyle başlasa bile konumsaldır.
2. **Seçenekler**: `--ad=değer`, `--ad değer`, `--bayrak` ve kısa biçim `-f` (tek harf; `-5` gibi sayılar seçenek değildir).
   Kısa seçenek, tanımın `alias`'ı üzerinden tam adına çevrilir. Seçeneğin türü boolean dışındaysa ve `=değer` verilmediyse
   sonraki sözcük onun değeridir. Tanımı olmayan seçenek kabul edilir: `true` olur, `=değer` varsa metin olur. `choices` varsa
   ve değer onlardan biri değilse hata fırlatılır. Değerler seçeneğin `type`'ına göre çevrilir.
3. Geri kalan her şey **konumsal sözcüktür**.

Sonra konumsal sözcükler `args` ile sıraya göre eşleşir. Her `ArgSpec { name, type?, required?, choices?, rest?, default?,
desc? }` için: değer yoksa `required` ise `missing: <name>` hatası, değilse varsa `default` alınır; `choices` dışında değer
`<name> must be one of: a | b` hatası verir; değer `type`'a göre çevrilir (`"number"` için `"x" is not a number` hatası;
`"boolean"`, `false`, `0`, `no`, `hayır`, `off` için false, diğerleri için true; `"string"` varsayılandır). `rest: true`
olan argüman **satırın kalanını** boşlukla birleştirip alır. Artakalan sözcükler (tanımı olmayanlar) sonuçta `rest` içine
gider.

Seçenek `default` değerleri önce atanır; bir değer onları ezmedikçe oradadırlar. Hatalar okunur iletili düz `Error`'dır
(`t` ile çevrilir); `Terminal` onları kullanım satırıyla birlikte kırmızı yazdırır.

## Parametreler

- `words` (`readonly string[]`): komut adından sonraki sözcükler (genellikle `tokenizeCommand`'dan).
- `args` (`ArgSpec[]`, varsayılan `[]`): sırayla konumsal argümanlar.
- `options` (`Record<string, OptionSpec>`, varsayılan `{}`): seçenek adına göre; her biri `{ type?, desc?, alias?, choices?,
  default? }`.

## Dönüş değeri

`{ args, options, rest }`: `args` ve `options` çevrilmiş değerlerin nesneleridir; `rest` artakalan konumsal sözcüklerin
listesidir.

## Örnek

```tsx
import { tokenizeCommand, parseArgs } from "march/ui";

const spec = {
  args: [{ name: "env", required: true, choices: ["staging", "prod"] }, { name: "count", type: "number" as const, default: 1 }],
  options: { force: { alias: "f", type: "boolean" as const }, tag: { type: "string" as const } },
};

const [, ...words] = tokenizeCommand("deploy prod 3 -f --tag=v2 extra");
const r = parseArgs(words, spec.args, spec.options);
// r.args    -> { env: "prod", count: 3 }
// r.options -> { force: true, tag: "v2" }
// r.rest    -> ["extra"]

try { parseArgs(["dev"], spec.args, spec.options); }
catch (e) { console.log((e as Error).message); } // <env> must be one of: staging | prod
```

## Sık yapılan hatalar

- `type: "number"` ya da `"string"` olan seçeneğin sonraki sözcüğü aldığını unutmak: `--tag v2` çalışır, ama `--tag --force`
  `--force`'u değer olarak kullanır.
- `type: "boolean"`'ın sonraki sözcüğü okumasını beklemek: boolean hiç okumaz; `--flag false` bayrak artı konumsal `false`'tur.
  `--flag=false` yaz.
- Son olmayan bir argümana `rest: true` vermek: bulunduğu konumdan itibaren her şeyi yutar.
- Bilinmeyen seçeneklerin hata vermesini beklemek: sessizce kabul edilir; katılık istiyorsan `options`'ı kendin denetle.
