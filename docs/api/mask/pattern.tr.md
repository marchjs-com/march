`pattern(src, options?)`, `"(999) 999 99 99"` gibi bir şablondan maske üretir. Maske, kişinin yazdığını üç şeye çeviren
nesnedir: görünen metin (`"(555) 123 45 67"`), ham değer (`"5551234567"`, yalnız kişinin seçtiği karakterler) ve alanın
tamam olup olmadığı. `pattern` en çok kullanacağınız türdür: telefon, kart numarası, posta kodu, plaka, kodlar. Diğer
türler (`number`, `date`, `text`, `dynamic`) aynı yapıda nesne döndürür.

## Ne zaman kullanılır

- Her konumun bilinen bir karakter türü aldığı sabit düzen: **pattern**.
- Düzeni yazılana göre değişen değer (kart markaları, ülkeye göre telefon): `dynamic`.
- Ayraçlı ve ondalıklı tutarlar: `number`. Tarih ve saat: `date`, `time`, `dateTime`.
- Serbest uzunlukta, karakterleri süzülen metin (IP adresi, slug): `text`.
- Formda `pattern`'i çoğu zaman kendiniz çağırmazsınız: metni `TextInput mask="…"` ya da `use:mask`'e verin; March
  derler (bkz. `compile`).

## Desen dili

- `9` rakam, `a` harf, `A` büyük yazılan harf (Türkçede `i` → `İ`), `*` harf ya da rakam. Harf her alfabeden olabilir.
  Bkz. `TOKENS`.
- `\x` sabit `x` karakteri (JS metninde `\\(` ile sabit `(`; `9 a A * [ ] { } \` için gerekir).
- `[ … ]` isteğe bağlı bölüm: yazılana dek görünmez; ondan sonraki zorunlu yuva yine zorunludur.
- `{n}` ya da `{n,m}` önündeki belirteci tekrarlar: `9{4}`, `A{2,3}`.
- Diğer her karakter sabittir; kişi yazarken kendiliğinden belirir.
- Metin yerine sabit karakterler ve RegExp'ler dizisi de verilebilir: `["(", /\d/, /\d/, ")"]`.

## Parametreler

- `src` — şablon metni ya da dizisi.
- `options.tokens` — ek ya da değiştirilen belirteçler. `options.slotChar` — boş yuvanın yer tutucusu (`"_"`).
- `options.template` — doldurulmamış kısım için gösterilen tüm şablon, konum başına bir karakter (`"GG.AA.YYYY"`).
- `options.accept(raw)` — yazarken çalışır: `false` reddeder, bir metin değeri düzeltir.
- `options.check(raw, formatted)` — değer için hata iletisi ya da `null`.
- `options.overwrite` — dolu maskede yazmak, kalanı itmek yerine sonraki karakterin üzerine yazar.
- `options.prepare(text)` — yapıştırılan ya da saklanan metni önce dönüştürür (`+90`, baştaki `0`'ı atmak).
- `options.locale` — harf büyütme dili (varsayılan: uygulama dili).
- `options.hint`, `inputmode`, `autocomplete`, `dir`, `name`, `toValue`, `fromValue` — üst veri ve
  `maskValue="parsed"` dönüşümü. Tüm yuvalar rakamsa `inputmode` `"numeric"`, `dir` `"ltr"` olur.

## Dönüş değeri

`format(raw)`, `parse(text)`, `insert(raw, from, to, text)` ve `check` içeren bir `Mask` (bkz. `compile`). `format`
`{ text, raw, complete, pos, rest }` döndürür.

## Örnek

```tsx
import { pattern, formatMask } from "march/mask";
import { TextInput } from "march/ui";

// "A" writes capitals, "9" takes digits, "[ ]" is optional: "34 ABC 123" or "34 AB 1234"
const plate = pattern("99 AA[A] 9{2,4}", { name: "plate" });
plate.format("34abc123").text;       // "34 ABC 123"

function Vehicle() {
  let $plate = "";
  return <TextInput aria-label="Plate" bind:value={$plate} mask={plate} />;   // $plate holds the raw "34ABC123"
}
```

## Sık yapılan hatalar

- Rakam için `0` kullanmak: rakam belirteci yalnız `9`'dur; `0` sabit karakter olur.
- Sabit olmasını istediğiniz belirteç harfini kaçırmamak (`"A"` büyük harf demektir, "A" karakteri değil).
- Deseni bileşen gövdesinde her çizimde yeniden kurmak; modül sabiti yapın, bir kez derlensin.
- `text`'i ham değer sanmak: `raw`'ı saklayın, `text`'i gösterin.
