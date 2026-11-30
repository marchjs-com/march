`FontPicker`, birinin yazı tipi seçmesini sağlar. Cihazın yazı tiplerini ve bir web yazı tipi kataloğunu (varsayılan olarak
Google Fonts'un yaklaşık 1.900 ailesi) her adın kendi yazı tipiyle çizildiği, aranabilir tek bir listede gösterir; böylece
kişiler tahmin etmek yerine bakarak seçer. Listenin altındaki örnek gösterim, kişinin kendi örnek metnini seçilen yazı
tipiyle, boyut, kalınlık ve italik denetimleriyle ve kopyalanacak CSS satırıyla gösterir. Bir düğmenin yanında
popover olarak, pencere olarak ya da sayfaya gömülü (inline) açılır. Değer aile adıdır; `onPick` yazı tipini kullanmak için
gereken her şeyi verir.

## Ne zaman kullanılır

- Bir tema düzenleyicisi, belge ya da poster düzenleyicisi, marka ayarları sayfası: bir kişinin yazı tipi seçtiği her yer.
- Yalnızca birkaç sabit seçenek varsa (üç yazı tipi): kendi seçeneklerinle bir **Select** ya da **Segmented** daha hafiftir.
- Yazı tipi değil renk seçiyorsan **ColorInput**; ikon seçiyorsan **IconPicker**.
- Kendi listeni yapmak istiyorsan yapı taşlarını kullan: `googleFonts()`, `filterFonts()`, `fontStack()`, `loadFont()`;
  FontPicker bunlardan yapılmıştır.

## Nasıl çalışır

`FontPicker` bir kez çalışır ve öğesini döndürür; durum sinyallerde yaşar. `value`, March'ın olağan form modelini izler:
`bind:value={$font}`, bir sinyal ya da `value` ile `onChange`. Aile adını (`"Inter"`) tutar; boş değer "seçilmedi"
demektir.

- Liste şu gruplardan oluşur: Favoriler, Son kullanılanlar, Sistem (cihaz yazı tipleri), sonra web kataloğu (varsayılan
  olarak "Google Fonts"). Arama yapınca Favoriler ve Son kullanılanlar gizlenir, yalnızca eşleşmeler görünür. Aramanın yanındaki
  sayı kaç ailenin eşleştiğini söyler.
- Katalog tembel yüklenir: liste ilk gösterildiğinde (popover'ı açınca, `view="inline"` için hemen). Yüklenirken bir
  durum satırı görünür; başarısız olursa bir "tekrar dene" düğmesi.
- Satırlar sanaldır (yalnızca görünürdekiler var). Bir satırın adı kendi yazı tipiyle çizilir: sistem yazı tipleri hemen,
  web yazı tipleri satır bir an görünümde kaldıktan sonra; ve yalnızca adın harfleri istenir (minik bir dosya), böylece tüm
  kataloğu kaydırmak yazı tiplerinin tamamını indirmez.
- Bir satırı seçmek değeri ayarlar, ailenin adını Son kullanılanlar'a ekler (son `recent` seçim, varsayılan 5), `onPick`'i
  çağırır ve web yazı tipinde önce gerçek yazı tipini sayfaya yükler (en çok 2,5 saniye bekler); böylece hemen
  ardından uyguladığın şey doğru çizilir. Yüklemeyi kendin yapmak için `load={false}` ver ve `choice.url`'yi kullan.
- Örnek gösterimdeki kalınlık ve italik, geçerli aile için seçimi yeniden çalıştırır (kalınlık ailenin sahip olduğu en yakın
  olana oturur); yani `onPick` yeni stille yeniden çağrılır.
- Favoriler, son seçimler ve izin yanıtı `localStorage`'da `storageKey` altında saklanır (varsayılan `"fonts"`; yani
  `fonts.favorites` vb.). `storageKey={false}` bunları yalnızca sayfa açıkken tutar.
- `askConsent` ile, ziyaretçi bir bildirimi onaylayana dek yazı tipi kaynağından hiçbir şey istenmez (Google IP adresini
  görür); sistem yazı tipleri çalışmaya devam eder. Kendi `/css2` sunucuna yönlendirmek için `source`, hiç yüklememek için
  `false` kullan.

## Prop'lar

- `value`, `bind:value`, `onChange` - aile adı.
- `view` - `"popover"` (varsayılan), `"dialog"` ya da `"inline"` (düğmesiz, panelin kendisi). Bir kez okunur.
- `open`, `onOpenChange` - popover'ı ya da pencereyi dışarıdan denetler (`open={$show}`); `open` yoksa kendini yönetir.
- `trigger` - kendi düğmen (bir düğüm ya da `api.toggle()`, `api.font()` ile `(api) => node`); `size`, `placement`
  (varsayılan `"bottom-start"`) ve `motion` (`"scale"`, `"fade"`, `"rise"`, `"none"`) varsayılan düğmeyi ve paneli biçimler.
- `system` - `true` (varsayılan: SYSTEM_FONTS), `false` ya da `source: "system"` ve `stack` taşıyan kendi aileleriniz.
- `catalog` - web yazı tipleri: varsayılan yerleşik Google kataloğu; `false` hiçbiri; bir `FontFamily` dizisi; ya da kendi
  kataloğunu getiren `() => Promise<FontFamily[]>`.
- `source` - web yazı tiplerinin nereden yüklendiği: `"google"` (varsayılan), sunucunun adresi, bir işlev ya da `false`.
- `askConsent`, `load`, `storageKey`, `deviceFonts` - yukarıya bak; `deviceFonts` (varsayılan true), tarayıcı destekliyorsa
  cihazda kurulu yazı tiplerini listeleyen bir düğme gösterir (ziyaretçiye sorar).
- `weight` (varsayılan 400), `italic`, `sample`, `onSample`, `preview` (`"name"` ya da `"sample"`), `category`, `sort`
  (`"popular"`, `"name"`, `"newest"`), `subset` - başlangıç durumu; prop değişirse her biri onu izler.
- `search`, `categories`, `sorts`, `subsets`, `favorites`, `recent`, `specimen`, `sizeControl`, `styleControls`, `css`,
  `meta`, `count`, `closeOnPick` - parçaları açar ya da kapatır (`closeOnPick` hariç hepsi varsayılan açık); `categories`,
  `sorts` ve `subsets` sunulacakların dizisini de kabul eder.
- `renderRow(font, { selected, favorite })`, `empty`, `labels`, `panelClass`, `class` - satırları, boş durumu, her metni
  (bir `labels` nesnesi; iki dil de yerleşiktir) ve sınıfları özelleştirir.
- `onPick(choice)` - `{ family, stack, category, source, weight, italic, url, font }` alır; `onFavorite(family, on)` bir
  yıldıza basılınca çalışır.
- `disabled`, `readonly` - seçici açılamaz ya da değiştirilemez.

## Örnek

```tsx
import { FontPicker } from "march/ui";

export function ThemeFont() {
  let $font = "Inter";
  let $css = '"Inter", sans-serif';

  return (
    <div>
      <FontPicker
        bind:value={$font}
        categories={["sans-serif", "serif", "monospace"]}
        askConsent
        // choice.stack is ready for CSS; the picker has already loaded the font into the page
        onPick={(choice) => ($css = choice.stack)}
      />
      <p style={{ fontFamily: $css }}>The quick brown fox jumps over the lazy dog.</p>
    </div>
  );
}
```

## Erişilebilirlik ve klavye

Varsayılan düğme, seçili aileyi (ya da "Choose a font") metni olarak gösterir; popover ya da pencere "Font picker" /
"Choose a font" adını taşır. Panel açılınca arama alanı odaklanır; ArrowDown ve ArrowUp alandan çıkmadan seçenekler
arasında gezer, Enter vurgulanan seçeneği seçer (yeni bir arama ilk eşleşmeyi vurgular). Liste, konumu duyurulan `option`
satırlarından oluşan bir `listbox`'tır; yıldızlar etiketli düğmelerdir ("Add Inter to favorites"); eşleşme sayısı nazik
(polite) bir canlı bölgedir; kategori ve sıralama etiketli segmentli denetimlerdir; yükleme ve hata iletileri durum ve
uyarı olarak duyurulur. Escape popover'ı ya da pencereyi kapatır.

## Sık yapılan hatalar

- `value`'yu CSS sanmak: o düz aile adıdır. `onPick`'ten `choice.stack`'i (ya da `fontStack()`) kullan.
- Sıkı bir CSP ya da gizlilik kuralları varken `source` veya `askConsent` ayarlamadan web yazı tipi kullanmak: bir yazı tipi
  önizlenir önizlenmez tarayıcı Google'ın yazı tipi sunucusuyla (`fonts.googleapis.com`) konuşur.
- Listelerde olmayan bir yazı tipi için `value` vermek: düğme adı gösterir ama o yazı tipiyle çizemez.
- `view`'un reaktif olmasını beklemek: bir kez okunur.
