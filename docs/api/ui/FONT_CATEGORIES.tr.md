`FONT_CATEGORIES`, March'ın yazı tipi araçlarının bildiği beş yazı tipi türünün listesidir ve FontPicker'ın onları
gösterdiği sırayı izler: `"sans-serif"`, `"serif"`, `"display"`, `"handwriting"` ve `"monospace"`. Bir bileşen değil,
`FontCategory` dizelerinden oluşan salt okunur bir dizidir.

## Ne zaman kullanılır

- Kendi yazı tipi listeni ya da süzgeç çubuğunu yapıyorsun ve FontPicker ile aynı kategorileri aynı sırada istiyorsun
  (bir chip sırası, bir select, bir açıklama).
- Dışarıdan gelen bir kategoriyi (kayıtlı bir ayar, bir URL) `FONT_CATEGORIES.includes(değer)` ile doğruluyorsun.
- FontPicker'ı yalnızca bazı kategorilerle sınırlamak istiyorsan bu diziye ihtiyacın yok: istediklerini `categories`
  prop'una ver (`categories={["serif", "monospace"]}`).

## Nasıl çalışır

Dizi bir sabittir: değişmez ve reaktif değildir. Bir adın dizideki sırası, yerleşik Google Fonts kataloğunun her
ailenin kategorisini nasıl sakladığıdır (katalog metni bir indeks tutar, `decodeCatalog()` onu yeniden ada çevirir); yani
sıra veri biçiminin parçasıdır, yeniden sıralama ya da elle düzenleme yapma. `FontCategory` bu beş dizenin birleşimidir.
Kategori, `fontStack()`'in bir web yazı tipinin adının arkasına eklediği genel yedeği belirler: `sans-serif` ve
`display` için `sans-serif`, `serif` için `serif`, `handwriting` için `cursive`, `monospace` için `monospace`.

## Örnek

```tsx
import { FONT_CATEGORIES, SYSTEM_FONTS, filterFonts, type FontCategory } from "march/ui";

// A tiny category switcher over the fonts every device has.
export function Categories() {
  let $category: FontCategory | "all" = "all";
  return (
    <div>
      <button on:click={() => ($category = "all")}>All</button>
      <For each={FONT_CATEGORIES}>
        {(c) => <button on:click={() => ($category = c())}>{c()}</button>}
      </For>
      <p>{filterFonts(SYSTEM_FONTS, { category: $category }).length} families</p>
    </div>
  );
}
```

## Sık yapılan hatalar

- Onu açık bir liste sanıp kendi kategorini eklemek: tür yalnızca bu beş değere izin verir ve `filterFonts()`
  kategorileri tam dize eşitliğiyle karşılaştırır.
- FontPicker'ı kısıtlamak için kullanmak: onun yerine `categories` ver; dizi yalnızca tam kümedir.
