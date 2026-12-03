`LyricCard`, bir şarkının birkaç satırı (ya da bir podcast'ten alıntı) içeren, kapağın renkleriyle çizilmiş paylaşılabilir bir karttır. Üç düzeni vardır: kare, hikâye (9:16) ve geniş (16:9); küçük bir kapağın yanında başlık ve sanatçı, büyük bir açılış tırnağı, yumuşak bir gradyan ve film grenine sahiptir.

## Ne zaman kullanılır

- Bir müzik ya da podcast sayfasında "Bu sözü paylaş" ya da "Bu alıntıyı paylaş".
- Bir parçanın bir anından sosyal ağlar için görüntü üretmek (satırları `linesFromCues()` seçer).
- Çalarken eşzamanlı söz göstermek için değil: `LyricsView` kullanın.

## Nasıl çalışır

Sayfadaki kart bir DOM önizlemesidir. `toImage({ type, scale })` (`onReady` ile) aynı kartı bir tuvale çizer; metni sayfanın kendi yazı tipleriyle karta sarar ve sığdırır, bir `Blob` döndürür; ekran görüntüsü kitaplığı kullanılmaz. İndir ve Paylaş (dosyayla sistem paylaşım sayfası) bunu kullanır. Renkler `march/av/palette`'in `coverPalette`'inden gelir (kapak yoksa ya da okunamıyorsa sakin koyu bir yedek). Satırlar `lines` (liste ya da metin) ya da `from` ve `to` saniyeleriyle bir `track` olarak verilir. Aynı çizim `drawLyricCard()` ve `lyricCardImage()` olarak, her düzenin boyutu `LYRIC_CARD_SIZES` olarak da vardır.

## Prop'lar

- `lines`: Satırlar: metin (yeni satırlardan bölünür) ya da liste.
- `track`: `from` ile `to` arasındaki CueTrack ya da ipuçlarından satırlar.
- `from`: Seçilen aralığın başı (saniye).
- `to`: Seçilen aralığın sonu (saniye).
- `title`: Şarkı ya da bölüm adı.
- `artist`: Sanatçı ya da konuşmacı.
- `cover`: Kapak resmi: küçük resim ve (`palette` yoksa) renkler.
- `palette`: Kendi renkleriniz (kapağınkilerin üstüne).
- `layout`: square (varsayılan), story (9:16) ya da wide (16:9).
- `align`: Metin hizası: start (varsayılan) ya da center.
- `grain`: Film greni (varsayılan true).
- `gradient`: Vurgu renginde yumuşak geçiş (varsayılan true).
- `quote`: Açılış tırnağı: true (varsayılan "“"), false ya da kendi metniniz.
- `brand`: Altta küçük bir satır (uygulamanızın adı).
- `font`: Kart ve görüntü için yazı tipi (varsayılan: sayfanınki).
- `width`: Önizleme genişliği (CSS uzunluğu, varsayılan 20rem).
- `download`: İndir düğmesi (varsayılan true).
- `share`: Tarayıcı dosya paylaşabiliyorsa Paylaş düğmesi (varsayılan true).
- `fileName`: Uzantısız dosya adı (varsayılan başlıktan).
- `image`: İndir / Paylaş için görüntü seçenekleri.
- `motion`: Satırlar sırayla yükselir; false sabit; ya da kendi fonksiyonunuz.
- `labels`: Kendi metinleriniz.
- `onReady`: Çizilince `{ toImage, palette }` alır.
- `onExport`: İndir ya da Paylaş'tan sonra görüntüyle çağrılır.
- `class`: Köke eklenen sınıflar.

## Örnek

```tsx
import { LyricCard, linesFromCues } from "march/player";

export const Quote = () => (
  <LyricCard lines={"First line\nSecond line"} title="Song" artist="Band" cover="/cover.jpg" layout="square" />
);

// the lines of a moment of a track
export const Moment = (p: { track: any }) => (
  <LyricCard track={p.track} from={42} to={51} layout="story" title="Song" artist="Band" />
);
```

## Sık yapılan hatalar

- CORS başlığı olmayan başka bir sitenin kapağını kullanmak: sayfa önizlemesi gösterir, ama dışa aktarılan görüntü onu dışarıda bırakır.
- Çok fazla satır seçmek: metin karta sığdırılır ama uzun metin küçülür. Üç ya da dört satır seçin.
- `Share` düğmesini her yerde beklemek: dosyalı sistem paylaşım sayfası yalnız bazı tarayıcılarda vardır; İndir her zaman çalışır.
