`decodeCatalog(fonts, subsets)`, March'ın yerleşik Google Fonts kataloğunun sıkıştırılmış metnini `FontFamily`
nesnelerinden oluşan bir diziye çevirir. Araçların ve testlerin kataloğu okuyabilmesi için dışa aktarılmış, dahili bir
yapı taşıdır; uygulama kodunda neredeyse hiç çağırmazsın, kataloğu yükleyip senin için çözen `googleFonts()`'u
çağırırsın.

## Ne zaman kullanılır

- Normal uygulama kodu: **googleFonts()** (bir kez yüklenen çözülmüş katalog) kullan ya da işi **FontPicker**'a bırak.
- `tools/gen-font-catalog.mjs` ile kataloğu yeniden üretiyor ya da inceliyorsun ve üretilen dosyanın içeriğine bakmak
  istiyorsun: `google-catalog.gen.ts`'nin dışa aktardığı iki sabitle `decodeCatalog(FONTS, SUBSETS)` çağır.

## Nasıl çalışır

Katalogda yaklaşık 1.900 aile var; bu yüzden her satırda bir aile olacak şekilde tek bir dize olarak saklanır:
`ad|kategori|dik kalınlıklar|italik kalınlıklar|alt kümeler|eklenme günü`. Dosyayı küçük tutmak için sütunların çoğu
koddur: kategori `FONT_CATEGORIES` içinde bir indekstir, kalınlıklar 36 tabanında yazılmış bit maskesidir (100'den
900'e her biri için bir bit), italik sütunundaki `=` "dikle aynı kalınlıklar", boş değer "italik yok" demektir, alt
kümeler ikinci dizeye işaret eden tek harfli (ya da `~` ve iki harf) indekslerdir, eklenme günü ise 2010-01-01'den
beri geçen günü 36 tabanında sayar. `decodeCatalog` satırları böler ve her sütunu açar; sonuçta her kayıtta `family`,
`category`, `source: "web"`, `weights`, `italics`, `subsets` ve `added` bulunur. Satır sırası korunur: ilk aile en çok
kullanılandır.

Saf bir işlevdir; yan etkisi ve önbelleği yoktur. Kataloğun tamamını çözmek hızlıdır ama bedava değildir; `googleFonts()`
sonucu bu yüzden modül düzeyinde bir promise'te tutar.

## Parametreler

- `fonts` - katalog metni, satır başına bir aile (`google-catalog.gen.ts`'nin `FONTS` dışa aktarımı).
- `subsets` - kodların işaret ettiği, boşlukla ayrılmış alt küme adları (`SUBSETS` dışa aktarımı).

## Dönüş değeri

En çok kullanılan önde olacak şekilde bir `FontFamily[]`.

## Örnek

```ts
import { decodeCatalog } from "march/ui";

// Two made-up lines in the catalog format: Inter (weights 100..900 upright, same italics) and a single-weight face.
const families = decodeCatalog("Inter|0|e7|=|01|2u3\nPacifico|3|8||0|1a", "latin latin-ext");
console.log(families[0].family, families[0].category); // "Inter" "sans-serif"
console.log(families[1].category);                      // "handwriting"
```

## Sık yapılan hatalar

- Her çizimde çağırmak: bir kez çöz (ya da yalnızca `googleFonts()`'u bekle).
- Kendi yazı tiplerin için katalog biçimini elle yazmak: bunun yerine FontPicker'ın `catalog` prop'una bir
  `FontFamily` dizisi ver.
