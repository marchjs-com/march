`parseNumber`, kullanıcının yazdığı bir sayıyı okur. İnsanlar `1.234,50`, `1,234.50`, `1 234,5` ya da `-12,5` yazar; bu
fonksiyon hepsini anlar ve gerçek bir sayı döndürür. Sayı alanları, alanın metnini değere çevirmek için bunu kullanır.

## Ne zaman kullanılır

- Kendi alanından gelen metni sayıya çevirmek: `parseNumber(text)`.
- Şema formu ya da `NumberInput` / `MoneyInput`: onlar bunu senin yerine çağırır.
- Bir sayıyı alana geri yazmak: `formatNumber`.
- Katı makine biçimleri (JSON, `"1234.5"` gibi bir API değeri): `Number()` kullan; `parseNumber` bilerek hoşgörülüdür.

## Nasıl çalışır

1. Metin kırpılır; boşluklar, bölünemez ve ince boşluklar, kesme işareti (`1'234`) silinir; tipografik eksi `−`, `-` olur.
2. Boş metin `null` verir (hiçbir şey yazmamak sıfır değildir). Rakam, `.`, `,` ve baştaki işaret dışındaki her şey `NaN`
   verir.
3. Hangi karakterin **ondalık ayraç** olduğuna karar verir:
   - hem `,` hem `.` varsa: sonda olan ondalık ayraçtır (`1.234,5` ve `1,234.5` ikisi de 1234,5 demektir);
   - biri birden çok kez geçiyorsa: yalnızca binlik ayraçtır (`1.234.567`);
   - yalnız biri ve bir kez geçiyorsa: dilin ondalık ayracıysa ondalık noktadır; değilse ardından tam üç rakam geliyorsa
     (ve öncesinde bir şey varsa) binlik ayraçtır, aksi halde ondalık ayraçtır.
4. Sonuç `Number(...)`'dır; sonlu olmayan sonuç `NaN` olur.

Belirsiz durum, tek ayraçtan sonra tam üç rakam gelmesidir; karar dile bağlıdır: İngilizcede `1,234` 1234, `1.234`
1,234'tür; Türkçede `1.234` 1234, `1,234` 1,234'tür.

## Parametreler

- `text` — her şey olabilir; `String()` ile metne çevrilir (`null` ve `undefined` boş sayılır).
- `loc` — belirsiz durumda kullanılan dil. Varsayılan: March'ın o anki `locale()`'i (abone olmadan okunur).

## Dönüş değeri

Bir `number`; boş girdi için `null`; sayı olmayan metin için `NaN`.

## Örnek

```tsx
import { parseNumber } from "march/ui";

function Quantity(props: { onValue: (n: number) => void }) {
  let $error = "";
  const read = (e: Event) => {
    const n = parseNumber((e.target as HTMLInputElement).value);
    if (n === null) { $error = ""; return; }              // empty: nothing to report
    if (Number.isNaN(n)) { $error = "Not a number"; return; }
    $error = "";
    props.onValue(n);
  };
  return <label>
    Quantity <input on:change={read} inputmode="decimal" />
    <span class="error">{$error}</span>
  </label>;
}
```

## Sık yapılan hatalar

- `null`'ı `0` gibi görmek: boş alan `null`'dır; sıfır yalnızca kullanıcı `0` yazınca olur.
- `if (!n)` ile denetlemek: hem `0`'ı hem `NaN`'ı eler. `null` ve `Number.isNaN`'ı ayrı ayrı karşılaştır.
- `1.234`'ün her zaman 1234 demek olduğunu sanmak: tek ayraç ve üç rakam olduğunda dile göre değişir.
