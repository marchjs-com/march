`parseDate(text, locale?)` kullanıcının yazdığı bir tarihi okur ve ISO metni olarak (`"2026-03-14"`) döndürür. ISO
metnini ve dilin kendi sırasındaki sayısal tarihleri anlar: Almancada `14.3.2026`, Amerikan İngilizcesinde `3/14/26`.
Boş girdiyi (`null`) gerçek bir tarih olmayan girdiden (`undefined`) ayırır; böylece "zorunlu" ile "geçerli bir tarih
değil" mesajlarını ayrı gösterebilirsin. `formatDate`'in tersidir ve DatePicker ile aynı kuralları izler.

## Ne zaman kullanılır

- Düz bir metin alanından, yapıştırılmış bir tablo hücresinden, CSV içe aktarımından ya da adres parametresinden tarih
  okumak.
- Bir şemada ya da sunucuda tarihleri, DatePicker'ın istemcide kullandığı kurallarla doğrulamak.
- Formda **DatePicker**'ı tercih et: bu kuralları yazarken uygular ve geçersiz tarihi asla saklamaz.

## Nasıl çalışır

1. Metin kırpılır; boş metin (ya da `null` / `undefined`) `null` döndürür.
2. `YYYY-M-D` (ISO; ay ve gün bir ya da iki haneli) doğrudan okunur.
3. Aksi halde metin rakam olmayan her karakterden bölünür; tam olarak üç sayı gerekir. Sıraları (gün / ay / yıl),
   `Intl.DateTimeFormat`'ın o dilde sayısal tarihi yazış biçiminden gelir. 100'den küçük bir yıl `2000 + yıl` okunur.
4. Ay 1–12, gün 1–31, yıl en az 1 olmalıdır. Ardından tarih kurulup takvime göre denetlenir; `31.02.2026` ya da
   `29.02.2023` `undefined` verir.

Sonuç saat dilimi olmayan bir takvim tarihidir; hiçbir şey UTC'ye ya da yerel saate kaydırılmaz.

## Parametreler

- `text` — yazılan metin (her değer metne çevrilir).
- `loc` — sırası kullanılacak dil (`"de"`, `"en-US"`, `"tr"`). Verilmezse çalışma ortamının varsayılan dili; uygulama
  dilini izlemek için March'ın `locale()`'ını ver.

## Dönüş değeri

- `"YYYY-MM-DD"` — geçerli bir tarih.
- `null` — metin boştu.
- `undefined` — metin geçerli bir tarih değil (parça sayısı yanlış, 13. ay, 31 Şubat).

## Örnek

```ts
import { parseDate } from "march/ui";

parseDate("14.3.2026", "de");    // "2026-03-14"
parseDate("3/14/26", "en-US");   // "2026-03-14"
parseDate("2026-03-14");         // "2026-03-14" (ISO, any locale)
parseDate("31.02.2026", "de");   // undefined: February has no 31st
parseDate("   ");                // null: empty

// validating an imported CSV column
function checkRow(cell: string): string | null {
  const iso = parseDate(cell, "tr");
  if (iso === null) return "Date is required";
  if (iso === undefined) return `"${cell}" is not a date`;
  return null;
}
```

## Sık yapılan hatalar

- Sonucu `if (!iso)` ile sınamak: "boş" ile "geçersiz"i karıştırır. `null` ve `undefined` ile ayrı karşılaştır.
- 2000'den önceki iki haneli yılları beklemek: `"1.1.95"` 2095 okunur. İçe aktarımlarda dört haneli yıl iste.
- Ay adlarını beklemek (`"14 Mart 2026"`): yalnızca sayısal tarihler ve ISO okunur.
- `min` / `max` denetimi beklemek: parseDate yalnızca tarihin var olduğunu denetler. ISO sonucu kendin karşılaştır.
