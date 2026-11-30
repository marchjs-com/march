`pickerKind(options, kind?)` tek bir soruyu yanıtlar: `ChoicePicker` bu seçenek listesine hangi görünümü verirdi?
ChoicePicker'ın içeride çalıştırdığı kuraldır; aynı kararı başka yerde de verebilmen için dışa aktarılmıştır: bir ayar
panelini buna göre düzenlemek, uygun bir genişlik seçmek ya da bir panelin görünümünü sabitleyen bir test yazmak için.

## Ne zaman kullanılır

- Seçenekleri ChoicePicker ile değil kendin çiziyorsun ve ChoicePicker'ın çizeceğiyle uyuşmalarını istiyorsun.
- Bir seçicinin sıkı bir satır mı yoksa combobox mı olacağını önceden bilmen gerekiyor; örneğin onu kendi satırına
  koymak için.
- Yalnızca bir seçici gereken sıradan uygulama kodunda `<ChoicePicker>` kullan; bunu senin yerine o çağırır.

## Nasıl çalışır

`kind` `"auto"` dışında bir şeyse olduğu gibi döner. `"auto"` (varsayılan) ile kurallar sırayla çalışır, ilk eşleşen
kazanır:

1. `options.length >= 10` → `"combobox"`.
2. herhangi bir seçeneğin boş olmayan `preview`'i var → `"cards"`.
3. `options.length <= 6` ve etiket uzunluklarının toplamı en fazla 42 karakter → `"segmented"`.
4. diğer durumlar → `"chips"`.

`"grid"` auto kuralından asla dönmez; yalnızca zorlanan bir tür olarak vardır.

## Parametreler

- `options` — ChoicePicker'ın aldığı liste: düz değerler (`["S", "M"]`), seçenek nesneleri (`{ value, label, preview? }`)
  ya da virgüllü bir metin (`"S, M"`). Önce normalleştirilir; kural her etiketin uzunluğunu ve `preview`'i okur.
- `kind` — `"auto"` (varsayılan) ya da zorlamak için `"segmented"`, `"chips"`, `"cards"`, `"grid"`, `"combobox"`.

## Dönüş değeri

`"segmented"`, `"chips"`, `"cards"`, `"grid"` ya da `"combobox"` (`PickerKind` türü).

## Örnek

```ts
import { pickerKind } from "march/ui";

const sizes = ["S", "M", "L", "XL"].map((s) => ({ value: s, label: s }));
pickerKind(sizes);                      // "segmented": 4 short labels
pickerKind(sizes, "chips");             // "chips": forced
const cities = Array.from({ length: 81 }, (_, i) => ({ value: i + 1, label: `City ${i + 1}` }));
pickerKind(cities);                     // "combobox": 10 or more options
```

## Sık yapılan hatalar

- Düz bir değerin etiketinin kendi metninden başka bir şey olmasını beklemek: `["S", "M"]` ve `"S, M"` çalışır, her
  değerin kendi metni etiketidir. Etiket değerden farklıysa seçenek nesneleri ver.
- Başka yazı sistemlerindeki etiketlerin genişliğe göre ölçülmesini beklemek: kural piksel değil karakter sayar; 42
  geniş CJK karakteri de "kısa" sayılır.
