`MomentShare`, bir parçanın ya da videonun "bu anını" paylaşır. Bir düğme küçük bir panel açar: büyük rakamlarla an, "1:23'ten başla" (varsayılan açık), başka bir an seçmek için zaman alanı, `#t=1:23` içeren bağlantı ve Kopyala düğmesi, tarayıcıda varsa sistem paylaşım sayfası ve QR kodunuz için bir yuva.

## Ne zaman kullanılır

- Bir podcast bölümünde, şarkıda, derste ya da videoda "Bu anı paylaş" düğmesi.
- Tam bir zamanda açılan bağlantılar (destek ve inceleme yorumları için de yararlı).
- Böyle bir bağlantıyı açmak için sayfa açılırken `seekToMoment()` çağırın.

## Nasıl çalışır

Bir `player` ile an, panel açıldığındaki oynatıcı zamanıdır; yoksa `time` (saniye) verin. Bağlantıyı `march/av`'ın `momentUrl()` işlevi yapar: `url` değeriniz (varsayılan geçerli sayfa), `#t=` ve zamanla; eski bir `#t=` değiştirilir. "Şuradan başla" anahtarı zamanın bağlantıda olup olmayacağını belirler, zaman alanı anı düzenler (`pick`). `copy` ve `native`, Kopyala düğmesini ve sistem paylaşım sayfasını gösterir ya da gizler. `qr`, bağlantı için QR kodunuzu döndüren bir işlevdir; kitaplık bir QR üreteci taşımaz. `inline` ile panel açılır pencere olmadan yerinde çizilir; `trigger`, `icon` ve `placement` düğmeyi ve açılır pencereyi yönetir. `onShare` yapılanı bildirir.

## Prop'lar

- `player`: Zamanı paylaşılan oynatıcı (march/av); panel açılırken okunur.
- `time`: Oynatıcı yokken an (saniye).
- `url`: Sayfa bağlantısı (varsayılan: geçerli adres); eski `#t=` değiştirilir.
- `title`: Paylaşım sayfası başlığı (varsayılan: çalan öğenin başlığı).
- `text`: Paylaşım sayfası metni.
- `startAt`: Anı bağlantıya koy (varsayılan true); `bind:startAt`.
- `onStartAtChange`: "Şuradan başlat" değişince çağrılır.
- `pick`: Başka bir an seçmek için zaman alanı (varsayılan true).
- `copy`: Kopyala düğmesi (varsayılan true).
- `native`: Tarayıcıda varsa sistem paylaşım düğmesi (varsayılan true).
- `qr`: Bağlantının altında QR kodunuz (ya da herhangi bir şey): `(url) => düğüm`.
- `inline`: Panel yerinde; düğme ve açılır pencere olmadan.
- `trigger`: Paneli ne açar: kendi düğümünüz ya da varsayılan düğmenin metni.
- `icon`: Varsayılan düğmenin ikonu (varsayılan bağlantı).
- `placement`: Panelin açıldığı yer (varsayılan bottom-start).
- `format`: Saat metni: `(saniye) => "1:23"`.
- `motion`: An değişince rakamlar zıplar; false (ya da azaltılmış hareket) sabit tutar.
- `labels`: Kendi metinleriniz.
- `onShare`: Kopyalama ya da paylaşımdan sonra bağlantıyla çağrılır.
- `class`: Köke eklenen sınıflar.

## Örnek

```tsx
import { MomentShare, seekToMoment } from "march/player";

// on the sharing side
export const Share = (p: { player: any }) => <MomentShare player={p.player} />;

// a fixed moment, drawn in place
export const Fixed = () => <MomentShare time={83} url="/ep/4" inline />;

// on the receiving page, once the player exists
export const open = (player: any) => seekToMoment(player); // "#t=1:23" -> seeks to 83 s
```

## Sık yapılan hatalar

- Alıcı sayfada `seekToMoment(player)` çağırmayı unutmak: bağlantı açılır ama baştan.
- Giriş gerektiren bir sayfanın bağlantısını paylaşmak: açan kişi oynatıcıya ulaşamayabilir.
- Hem `player` hem `time` vermek: panel açılırken oynatıcının zamanı kazanır.
