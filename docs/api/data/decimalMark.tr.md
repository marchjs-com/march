`decimalMark(lang?)` bir dilin bir sayının tam ve kesir kısmı arasında kullandığı karakteri döndürür: İngilizcede
`"."`, Türkçe, Almanca ya da Fransızcada `","`. `Intl.NumberFormat`'a o dilin `1.5`'i nasıl yazdığını sorar; bu yüzden
her zaman tarayıcının sayı biçimlendirirken kullandığı işaretin aynısıdır. Bağımsız değişken verilmezse sayfanın o anki
March dilini kullanır.

## Ne zaman kullanılır

Sayı metnini `Intl.NumberFormat` yerine kendin kurarken kullan: bir sayacın çark metni (Odometer onu `drumText`'e
verir), sayısal bir girişin maskesi, insanların yazdığını kabul etmesi gereken bir ayrıştırıcı. Yalnızca bir sayıyı
göstereceksen `Intl.NumberFormat(locale()).format(n)` daha basittir; gruplamayı ve işaretleri de halleder.

## Parametreler

- `lang` — BCP 47 dil etiketi (`"tr"`, `"en-US"`, `"de-CH"`). Varsayılan: March i18n'deki `locale()`, sayfanın dili.

## Dönüş değeri

Tek karakterlik bir metin; genellikle `"."` ya da `","` (bazı diller başka karakterler kullanır; örneğin Mısır Arapçası
`ar-EG` için `"٫"`). Etiket geçersizse ya da ortamda `Intl` desteği yoksa `"."` döner.

## Örnek

```ts
import { decimalMark } from "march/data";

decimalMark("en");   // "."
decimalMark("tr");   // ","
decimalMark();       // the page's language

// accept "12,5" on a Turkish page and "12.5" on an English one
function parseAmount(text: string): number {
  const mark = decimalMark();
  return Number(text.replace(/\s/g, "").split(mark).map((p) => p.replace(/[.,]/g, "")).join("."));
}
```

## Sık yapılan hatalar

- Açılışta bir kez çağırıp sonucu saklamak: sayfanın dili çalışırken değişebilir. Gerektiği yerde çağır (ucuzdur) ya
  da `locale()`'i okuyan bir computed içinde kullan.
- Binlik ayırıcının "öbür" karakter olduğunu sanmak: İsviçre Almancası (`de-CH`) binler için kesme
  işareti kullanır. Tam biçimlendirme için `Intl.NumberFormat` kullan.
