`LyricsView`, eşzamanlı şarkı sözü gösterir. Söylenen satır, hareket motorunun bir yayıyla ortaya kayar, söylenen satırlar solar, sonraki satırlar biraz daha soluk bekler ve karaoke söylendikçe her kelimeyi doldurur. Bir satıra tıklamak ya da Enter oraya atlar; okuyucu uzaklaşınca "şimdiye dön" çipi izlemeyi geri getirir.

## Ne zaman kullanılır

- Bir oynatıcının yanında ya da altında, tam ekran "şimdi çalıyor" sayfasında ya da karaoke ekranında şarkı sözü.
- Düetler: şarkıcı başına renk ve yan, satır altında romanizasyon ya da çeviriler.
- Konuşanlı ve aramalı tam döküm için `TranscriptView` kullanın.

## Nasıl çalışır

Bir `player` (`march/av`'dan) ya da `onSeek` ile bir `time` erişimcisi okur. Sözler bir `track` (`march/captions`), herhangi bir altyazı ya da söz biçiminde `src` adresi ya da ham `text` olarak gelir. Doldurma, dosyanın kelime zamanlarını (gelişmiş LRC, ASS `\k`, Whisper) kullanır; satırın yoksa süresini hecelere yayar (`syllables(text, "tr")`, Türkçe ünlü kurallarıyla, `spreadWords()` üzerinden). `look` ve `animation` biçemi seçer; `speakers` her şarkıcıyı renklendirir ve yerleştirir; `breaks` satırlar arası boşluğu gösterir (örneğin geri sayım); `beat` bir seviyeyle atar. İzleme `scrollFollower()` ile, bir `FollowChip` eşliğinde yapılır.

## Prop'lar

- `track`: Ayrıştırılmış parça olarak sözler (march/captions).
- `src`: Herhangi bir biçimde söz / altyazı dosyasının adresi.
- `text`: Ham metin: herhangi bir altyazı biçimi ya da düz satırlar (sabit liste).
- `lang`: Hece bölme dili (varsayılan parçanınki, yoksa "tr").
- `player`: İzlenecek ve sarılacak oynatıcı (march/av).
- `time`: Güncel zaman, saniye (oynatıcı yokken).
- `onSeek`: Tıklama / Enter ile seçilen satırın başlangıcıyla çağrılır.
- `onLine`: Söylenen satır değişince çağrılır.
- `onLoad`: Parça yüklenince çağrılır.
- `look`: stage (varsayılan), scroll, single ya da strip.
- `animation`: fill (varsayılan karaoke), fill-up, gradient, ball, glow, grow, blur, rise, drum (3B çark), typewriter, scramble, wave, none; ya da kendi işleviniz.
- `lineIn`: Yalnız satır girişi: ad, kendi işleviniz ya da false (varsayılan: `animation`ın getirdiği).
- `wordIn`: Yalnız kelime başlangıcı: "lift", "pop", kendi işleviniz ya da false.
- `motion`: false: hiç hareket yok, düz vurgu (azaltılmış hareket de böyle).
- `beat`: Etkin satırı titreten 0–1 vuruş düzeyi.
- `speakers`: Ada göre şarkıcılar: renk ve yan.
- `translation`: Her satırın altında çeviri (varsayılan true).
- `romanization`: Latin harfli okunuş satırı (varsayılan false).
- `syllabify`: Kelime zamanı yoksa satır süresini hecelere dağıt (varsayılan true).
- `breaks`: Enstrümantal aralar: "notes" (varsayılan), "countdown" ya da false.
- `breakGap`: Satırlar arasında en az bu kadar (sn) sessizlik ara olur (varsayılan 6).
- `plain`: Sade kip: sabit liste, soluklaştırma, hareket ve otomatik kaydırma yok.
- `size`: Yazı boyutu: sm, md (varsayılan), lg, xl ya da ölçek sayısı.
- `contrast`: Yüksek karşıtlık: tam renk metin, söylenen kelimeler altı çizili, bulanıklık yok.
- `announce`: Her yeni satırı nazik canlı bölgede duyur (müzikte varsayılan kapalı).
- `resume`: Okuyucu kaydırınca bu kadar ms sonra yeniden izle (varsayılan yalnız çip).
- `backChip`: "Şimdiye dön" çipi: true (varsayılan), false ya da kendi düğümünüz.
- `labels`: Kendi metinleriniz.
- `class`: Köke eklenen sınıflar.

## Örnek

```tsx
import { LyricsView } from "march/player";

// follows a player
export const Song = (p: { player: any }) => <LyricsView player={p.player} src="/media/song.lrc" />;

// follows your own time, with a duet
let $t = 0;
export const Duet = (p: { lrc: string }) => (
  <LyricsView
    text={p.lrc} time={() => $t} onSeek={(s) => ($t = s)}
    look="scroll" animation="ball" breaks="countdown"
    speakers={{ F: { color: "brand-pink", side: "end" }, M: { color: "brand-blue" } }}
  />
);
```

## Sık yapılan hatalar

- Ne `player` ne `time` vermek: görünüm geçerli satırı bilemez.
- Düz bir LRC'den kelime kelime doldurma beklemek: satır süresini hecelere yayar; bu bir tahmindir. Tam doldurma için kelime zamanlı dosya kullanın.
- Görünüme kaydırma payı olmayan sabit küçük bir yükseklik vermek: kayabilen bir kutuya ihtiyacı vardır.
