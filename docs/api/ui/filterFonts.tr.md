`filterFonts(list, filter)`, bir `FontFamily` listesini arama metnine, kategoriye ve alt kümeye göre daraltır ve sonucu
istediğin sıraya dizer. FontPicker'ın kendi listesi için kullandığı işlevin aynısıdır; böylece yerleşik olanla birebir
aynı şekilde bulan ve sıralayan özel bir yazı tipi tarayıcısı yapabilirsin.

## Ne zaman kullanılır

- Kendi yazı tipi listeni çiziyorsun (bir açılır liste, örnek kartları ızgarası) ve arama, kategori ve alt küme süzgeci
  istiyorsun.
- Bir kataloğun yalnızca bir kısmını göstermek istiyorsun; örneğin Kiril alfabeli serif aileleri, ada göre sıralı.
- Hazır bir yazı tipi seçici yeterliyse **FontPicker** kullan; bu süzgeçler arayüzünde zaten var.

## Nasıl çalışır

`filterFonts` saf bir işlevdir: argümanları okur, yeni bir dizi döndürür ve `list`'i asla değiştirmez. Bir aileyi
yalnızca etkin her süzgeç kabul ederse tutar:

- `category` - `FONT_CATEGORIES`'ten biri. `"all"`, `null` ya da hiç vermemek kategori süzgeci yok demektir.
- `subset` - `"cyrillic"` ya da `"latin-ext"` gibi bir yazı sistemi; `"all"`, `null` ya da boş alt küme süzgeci yok
  demektir. `subsets` listesi boş olan bir aile (alt kümelerin bilinmediği bir sistem yazı tipi) alt küme yüzünden
  asla gizlenmez.
- `query` - aile adıyla eşleştirilir; aksan ve büyük/küçük harf yok sayılır, bu yüzden `"ozgur"` "Özgür"ü bulur. Metinle
  başlayan adlar, yalnızca metni içerenlerden önce listelenir. Her şeyi tutmak için boş bırak.
- `sort` - `"popular"` (varsayılan) verdiğin listenin sırasını korur; Google kataloğunda bu, en çok kullanılandan
  başlar. `"name"` `localeCompare` ile alfabetik sıralar. `"newest"` en son eklenen aileleri öne alır (`added` günü
  olmayanlar en eski sayılır). Sıralama "ile başlayan" grubuna ve "içeren" grubuna ayrı uygulanır; sorguyla birlikte en iyi
  eşleşmeler hep üstte kalır.

## Parametreler

- `list` - aranacak aileler; örneğin `await googleFonts()` ya da `SYSTEM_FONTS`.
- `filter` - `{ query?, category?, subset?, sort? }` nesnesi; her anahtar isteğe bağlıdır.

## Dönüş değeri

Yeni bir `FontFamily[]`.

## Örnek

```tsx
import { googleFonts, filterFonts, type FontFamily } from "march/ui";

export function SerifFonts() {
  let $all: FontFamily[] = [];
  let $query = "";
  googleFonts().then((list) => ($all = list)); // the catalog arrives later: the view updates then

  return (
    <div>
      <input bind:value={$query} placeholder="Search serif fonts" />
      <ul>
        <For each={filterFonts($all, { query: $query, category: "serif", sort: "name" }).slice(0, 20)} key="family">
          {(f) => <li style={{ fontFamily: f().family }}>{f().family}</li>}
        </For>
      </ul>
    </div>
  );
}
```

## Sık yapılan hatalar

- Yerinde sıralamasını ya da `list`'i değiştirmesini beklemek: döndürülen diziyi kullan.
- `sort: "popular"` verip bir popülerlik puanı beklemek: yalnızca verdiğin sırayı korur. Başka bir "popüler" sıra
  gerekiyorsa listeni önce kendin sırala.
- `filterFonts`'un yazı tipi yüklemediğini unutmak: yukarıdaki örnekteki adlar, yazı tipleri sayfada değilse kendi
  yazı tipleriyle çizilmez (bkz. `loadFont()`).
